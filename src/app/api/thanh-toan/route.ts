import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import ThanhToan from '@/models/ThanhToan';
import HoaDon from '@/models/HoaDon';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

// GET - Lấy danh sách thanh toán (tối ưu với aggregation pipeline)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const hopDongId = searchParams.get('hopDongId');
    const hoaDonId = searchParams.get('hoaDonId');

    const skip = (page - 1) * limit;
    const mongooseModule = await import('mongoose');
    
    // Build aggregation pipeline
    const pipeline: object[] = [];

    // Stage 1: Match by hoaDon or filter via hopDong lookup
    if (hopDongId) {
      // Lookup to HoaDon collection to filter by hopDong
      pipeline.push({
        $lookup: {
          from: 'hoaDons',
          localField: 'hoaDon',
          foreignField: '_id',
          as: 'hoaDon_data'
        }
      });
      pipeline.push({
        $match: {
          'hoaDon_data.hopDong': new mongooseModule.Types.ObjectId(hopDongId)
        }
      });
    } else if (hoaDonId) {
      pipeline.push({
        $match: {
          hoaDon: new mongooseModule.Types.ObjectId(hoaDonId)
        }
      });
    }

    // Stage 2: Lookup hoaDon with nested lookups for phong and khachThue
    if (!hopDongId) {
      pipeline.push({
        $lookup: {
          from: 'hoaDons',
          localField: 'hoaDon',
          foreignField: '_id',
          as: 'hoaDon_data'
        }
      });
    }

    pipeline.push({
      $unwind: {
        path: '$hoaDon_data',
        preserveNullAndEmptyArrays: true
      }
    });

    // Stage 3: Lookup phong
    pipeline.push({
      $lookup: {
        from: 'phongs',
        localField: 'hoaDon_data.phong',
        foreignField: '_id',
        as: 'phong_data'
      }
    });

    // Stage 4: Lookup khachThue
    pipeline.push({
      $lookup: {
        from: 'khachThues',
        localField: 'hoaDon_data.khachThue',
        foreignField: '_id',
        as: 'khachThue_data'
      }
    });

    // Stage 5: Lookup nguoiNhan
    pipeline.push({
      $lookup: {
        from: 'NguoiDungs',
        localField: 'nguoiNhan',
        foreignField: '_id',
        as: 'nguoiNhan_data'
      }
    });

    // Stage 6: Project fields
    pipeline.push({
      $project: {
        _id: 1,
        soTien: 1,
        phuongThuc: 1,
        thongTinChuyenKhoan: 1,
        ngayThanhToan: 1,
        ghiChu: 1,
        anhBienLai: 1,
        ngayTao: 1,
        hoaDon: {
          _id: '$hoaDon_data._id',
          maHoaDon: '$hoaDon_data.maHoaDon',
          thang: '$hoaDon_data.thang',
          nam: '$hoaDon_data.nam',
          tongTien: '$hoaDon_data.tongTien',
          phong: { $arrayElemAt: ['$phong_data.maPhong', 0] },
          khachThue: { $arrayElemAt: ['$khachThue_data.hoTen', 0] }
        },
        nguoiNhan: {
          _id: { $arrayElemAt: ['$nguoiNhan_data._id', 0] },
          hoTen: { $arrayElemAt: ['$nguoiNhan_data.hoTen', 0] },
          email: { $arrayElemAt: ['$nguoiNhan_data.email', 0] }
        }
      }
    });

    // Stage 7: Sort by ngayThanhToan descending
    pipeline.push({
      $sort: { ngayThanhToan: -1 }
    });

    // Get total count before pagination
    const countPipeline = pipeline.slice(0, -1);
    countPipeline.push({ $count: 'total' });
    const countResult = await ThanhToan.aggregate(countPipeline);
    const total = countResult.length > 0 ? countResult[0].total : 0;

    // Stage 8 & 9: Skip and limit for pagination
    pipeline.push({ $skip: skip });
    pipeline.push({ $limit: limit });

    const thanhToans = await ThanhToan.aggregate(pipeline);

    return NextResponse.json({
      success: true,
      data: thanhToans,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching thanh toan:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Tạo thanh toán mới
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const body = await request.json();
    const {
      hoaDonId,
      soTien,
      phuongThuc,
      thongTinChuyenKhoan,
      ngayThanhToan,
      ghiChu,
      anhBienLai
    } = body;

    // Validate required fields
    if (!hoaDonId || !soTien || !phuongThuc) {
      return NextResponse.json(
        { message: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      );
    }

    // Kiểm tra hóa đơn tồn tại
    const hoaDon = await HoaDon.findById(hoaDonId);
    if (!hoaDon) {
      return NextResponse.json(
        { message: 'Hóa đơn không tồn tại' },
        { status: 404 }
      );
    }

    // Kiểm tra số tiền thanh toán không vượt quá số tiền còn lại
    if (soTien > hoaDon.conLai) {
      return NextResponse.json(
        { message: 'Số tiền thanh toán không được vượt quá số tiền còn lại' },
        { status: 400 }
      );
    }

    // Validate thông tin chuyển khoản nếu phương thức là chuyển khoản
    if (phuongThuc === 'chuyenKhoan' && !thongTinChuyenKhoan) {
      return NextResponse.json(
        { message: 'Thông tin chuyển khoản là bắt buộc' },
        { status: 400 }
      );
    }

    // Tạo thanh toán mới
    const thanhToan = new ThanhToan({
      hoaDon: hoaDonId,
      soTien,
      phuongThuc,
      thongTinChuyenKhoan: phuongThuc === 'chuyenKhoan' ? thongTinChuyenKhoan : undefined,
      ngayThanhToan: ngayThanhToan ? new Date(ngayThanhToan) : new Date(),
      nguoiNhan: session.user.id,
      ghiChu,
      anhBienLai
    });

    await thanhToan.save();

    // Cập nhật hóa đơn
    hoaDon.daThanhToan += soTien;
    hoaDon.conLai = hoaDon.tongTien - hoaDon.daThanhToan;
    
    if (hoaDon.conLai <= 0) {
      hoaDon.trangThai = 'daThanhToan';
    } else if (hoaDon.daThanhToan > 0) {
      hoaDon.trangThai = 'daThanhToanMotPhan';
    }

    await hoaDon.save();

    // Lấy dữ liệu đầy đủ bằng aggregation pipeline
    const pipeline: object[] = [
      {
        $match: { _id: thanhToan._id }
      },
      {
        $lookup: {
          from: 'hoaDons',
          localField: 'hoaDon',
          foreignField: '_id',
          as: 'hoaDon_data'
        }
      },
      {
        $unwind: '$hoaDon_data'
      },
      {
        $lookup: {
          from: 'phongs',
          localField: 'hoaDon_data.phong',
          foreignField: '_id',
          as: 'phong_data'
        }
      },
      {
        $lookup: {
          from: 'khachThues',
          localField: 'hoaDon_data.khachThue',
          foreignField: '_id',
          as: 'khachThue_data'
        }
      },
      {
        $lookup: {
          from: 'hopDongs',
          localField: 'hoaDon_data.hopDong',
          foreignField: '_id',
          as: 'hopDong_data'
        }
      },
      {
        $lookup: {
          from: 'NguoiDungs',
          localField: 'nguoiNhan',
          foreignField: '_id',
          as: 'nguoiNhan_data'
        }
      },
      {
        $project: {
          _id: 1,
          soTien: 1,
          phuongThuc: 1,
          thongTinChuyenKhoan: 1,
          ngayThanhToan: 1,
          ghiChu: 1,
          anhBienLai: 1,
          ngayTao: 1,
          hoaDon: {
            _id: '$hoaDon_data._id',
            maHoaDon: '$hoaDon_data.maHoaDon',
            thang: '$hoaDon_data.thang',
            nam: '$hoaDon_data.nam',
            tongTien: '$hoaDon_data.tongTien',
            daThanhToan: '$hoaDon_data.daThanhToan',
            conLai: '$hoaDon_data.conLai',
            phong: {
              _id: { $arrayElemAt: ['$phong_data._id', 0] },
              maPhong: { $arrayElemAt: ['$phong_data.maPhong', 0] }
            },
            khachThue: {
              _id: { $arrayElemAt: ['$khachThue_data._id', 0] },
              hoTen: { $arrayElemAt: ['$khachThue_data.hoTen', 0] }
            },
            hopDong: {
              _id: { $arrayElemAt: ['$hopDong_data._id', 0] },
              maHopDong: { $arrayElemAt: ['$hopDong_data.maHopDong', 0] }
            }
          },
          nguoiNhan: {
            _id: { $arrayElemAt: ['$nguoiNhan_data._id', 0] },
            hoTen: { $arrayElemAt: ['$nguoiNhan_data.hoTen', 0] },
            email: { $arrayElemAt: ['$nguoiNhan_data.email', 0] }
          }
        }
      }
    ];

    const resultData = await ThanhToan.aggregate(pipeline);
    const responseData = resultData.length > 0 ? resultData[0] : thanhToan;

    return NextResponse.json({
      success: true,
      data: responseData,
      message: 'Tạo thanh toán thành công'
    });
  } catch (error) {
    console.error('Error creating thanh toan:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}