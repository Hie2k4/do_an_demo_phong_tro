import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import HoaDon from '@/models/HoaDon';
import HopDong from '@/models/HopDong';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PhiDichVu } from '@/types';

// GET - Lấy danh sách hóa đơn
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const hopDongId = searchParams.get('hopDongId');
    const trangThai = searchParams.get('trangThai');

    // Nếu có ID, lấy hóa đơn cụ thể
    if (id) {
      const pipeline = [
        { $match: { _id: new mongoose.Types.ObjectId(id) } },
        {
          $lookup: {
            from: 'hopdongs',
            localField: 'hopDong',
            foreignField: '_id',
            as: 'hopDong',
            pipeline: [{ $project: { maHopDong: 1 } }]
          }
        },
        {
          $lookup: {
            from: 'phongs',
            localField: 'phong',
            foreignField: '_id',
            as: 'phong',
            pipeline: [{ $project: { maPhong: 1 } }]
          }
        },
        {
          $lookup: {
            from: 'khachthues',
            localField: 'khachThue',
            foreignField: '_id',
            as: 'khachThue',
            pipeline: [{ $project: { hoTen: 1, soDienThoai: 1 } }]
          }
        },
        {
          $addFields: {
            hopDong: { $arrayElemAt: ['$hopDong', 0] },
            phong: { $arrayElemAt: ['$phong', 0] },
            khachThue: { $arrayElemAt: ['$khachThue', 0] }
          }
        },
        {
          $project: {
            _id: 1,
            maHoaDon: 1,
            hopDong: 1,
            phong: 1,
            khachThue: 1,
            thang: 1,
            nam: 1,
            tienPhong: 1,
            tienDien: 1,
            soDien: 1,
            chiSoDienBanDau: 1,
            chiSoDienCuoiKy: 1,
            tienNuoc: 1,
            soNuoc: 1,
            chiSoNuocBanDau: 1,
            chiSoNuocCuoiKy: 1,
            phiDichVu: 1,
            tongTien: 1,
            daThanhToan: 1,
            conLai: 1,
            trangThai: 1,
            hanThanhToan: 1,
            ghiChu: 1,
            ngayTao: 1,
            ngayCapNhat: 1
          }
        }
      ];

      const result = await HoaDon.aggregate(pipeline);
      
      if (!result || result.length === 0) {
        return NextResponse.json(
          { message: 'Hóa đơn không tồn tại' },
          { status: 404 }
        );
      }

      const hoaDonObj = result[0];
      
      // Xử lý dữ liệu cũ không có chỉ số điện nước
      if (hoaDonObj.chiSoDienBanDau === undefined) {
        hoaDonObj.chiSoDienBanDau = 0;
      }
      if (hoaDonObj.chiSoDienCuoiKy === undefined) {
        hoaDonObj.chiSoDienCuoiKy = hoaDonObj.chiSoDienBanDau;
      }
      if (hoaDonObj.chiSoNuocBanDau === undefined) {
        hoaDonObj.chiSoNuocBanDau = 0;
      }
      if (hoaDonObj.chiSoNuocCuoiKy === undefined) {
        hoaDonObj.chiSoNuocCuoiKy = hoaDonObj.chiSoNuocBanDau;
      }

      return NextResponse.json({
        success: true,
        data: hoaDonObj
      });
    }

    // Build match stage based on filters
    const matchStage: Record<string, unknown> = {};
    if (hopDongId) {
      matchStage.hopDong = new mongoose.Types.ObjectId(hopDongId);
    }
    if (trangThai) {
      matchStage.trangThai = trangThai;
    }

    // Aggregation pipeline for list query
    const skip = (page - 1) * limit;
    const pipeline = [
      { $match: matchStage },
      { $sort: { nam: -1, thang: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $lookup: {
          from: 'hopdongs',
          localField: 'hopDong',
          foreignField: '_id',
          as: 'hopDong',
          pipeline: [{ $project: { maHopDong: 1 } }]
        }
      },
      {
        $lookup: {
          from: 'phongs',
          localField: 'phong',
          foreignField: '_id',
          as: 'phong',
          pipeline: [{ $project: { maPhong: 1 } }]
        }
      },
      {
        $lookup: {
          from: 'khachthues',
          localField: 'khachThue',
          foreignField: '_id',
          as: 'khachThue',
          pipeline: [{ $project: { hoTen: 1, soDienThoai: 1 } }]
        }
      },
      {
        $addFields: {
          hopDong: { $arrayElemAt: ['$hopDong', 0] },
          phong: { $arrayElemAt: ['$phong', 0] },
          khachThue: { $arrayElemAt: ['$khachThue', 0] }
        }
      },
      {
        $project: {
          _id: 1,
          maHoaDon: 1,
          hopDong: 1,
          phong: 1,
          khachThue: 1,
          thang: 1,
          nam: 1,
          tienPhong: 1,
          tienDien: 1,
          soDien: 1,
          chiSoDienBanDau: 1,
          chiSoDienCuoiKy: 1,
          tienNuoc: 1,
          soNuoc: 1,
          chiSoNuocBanDau: 1,
          chiSoNuocCuoiKy: 1,
          phiDichVu: 1,
          tongTien: 1,
          daThanhToan: 1,
          conLai: 1,
          trangThai: 1,
          hanThanhToan: 1,
          ngayTao: 1,
          ngayCapNhat: 1
        }
      }
    ];

    const hoaDons = await HoaDon.aggregate(pipeline);

    // Xử lý dữ liệu cũ không có chỉ số điện nước
    const processedHoaDons = hoaDons.map(hoaDon => {
      if (hoaDon.chiSoDienBanDau === undefined) {
        hoaDon.chiSoDienBanDau = 0;
      }
      if (hoaDon.chiSoDienCuoiKy === undefined) {
        hoaDon.chiSoDienCuoiKy = hoaDon.chiSoDienBanDau;
      }
      if (hoaDon.chiSoNuocBanDau === undefined) {
        hoaDon.chiSoNuocBanDau = 0;
      }
      if (hoaDon.chiSoNuocCuoiKy === undefined) {
        hoaDon.chiSoNuocCuoiKy = hoaDon.chiSoNuocBanDau;
      }
      
      return hoaDon;
    });

    // Count total documents matching the filter
    const countPipeline = [{ $match: matchStage }, { $count: 'total' }];
    const countResult = await HoaDon.aggregate(countPipeline);
    const total = countResult.length > 0 ? countResult[0].total : 0;

    return NextResponse.json({
      success: true,
      data: processedHoaDons,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching hoa don:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Tạo hóa đơn mới
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const body = await request.json();
    const {
      maHoaDon,
      hopDong,
      thang,
      nam,
      tienPhong,
      chiSoDienBanDau,
      chiSoDienCuoiKy,
      chiSoNuocBanDau,
      chiSoNuocCuoiKy,
      phiDichVu,
      ghiChu
    } = body;

    // Validate required fields
    if (!hopDong) {
      return NextResponse.json(
        { message: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      );
    }

    // Kiểm tra hợp đồng tồn tại
    const hopDongData = await HopDong.findById(hopDong)
      .populate('phong')
      .populate('khachThueId');
    
    if (!hopDongData) {
      return NextResponse.json(
        { message: 'Hợp đồng không tồn tại' },
        { status: 404 }
      );
    }

    // Tạo mã hóa đơn (sử dụng mã từ frontend hoặc tự sinh)
    let finalMaHoaDon = maHoaDon;
    
    if (!finalMaHoaDon || finalMaHoaDon.trim() === '') {
      const currentDate = new Date();
      const year = currentDate.getFullYear();
      const month = String(currentDate.getMonth() + 1).padStart(2, '0');
      const day = String(currentDate.getDate()).padStart(2, '0');
      const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
      
      finalMaHoaDon = `HD${year}${month}${day}${randomNum}`;
    }

    // Kiểm tra mã hóa đơn đã tồn tại chưa
    const existingHoaDon = await HoaDon.findOne({ maHoaDon: finalMaHoaDon });
    if (existingHoaDon) {
      // Nếu mã từ frontend bị trùng, tự sinh mã mới
      const currentDate = new Date();
      const year = currentDate.getFullYear();
      const month = String(currentDate.getMonth() + 1).padStart(2, '0');
      const day = String(currentDate.getDate()).padStart(2, '0');
      const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
      
      finalMaHoaDon = `HD${year}${month}${day}${randomNum}`;
    }

    let hoaDonData: Record<string, unknown> = {
      maHoaDon: finalMaHoaDon,
      hopDong: hopDong,
      phong: hopDongData.phong,
      khachThue: hopDongData.nguoiDaiDien,
      ghiChu
    };

    // Hóa đơn hàng tháng
    if (!thang || !nam || tienPhong === undefined) {
      return NextResponse.json(
        { message: 'Thiếu thông tin cho hóa đơn hàng tháng' },
        { status: 400 }
      );
    }

    // Kiểm tra hóa đơn tháng này đã tồn tại chưa
    const existingMonthlyHoaDon = await HoaDon.findOne({
      hopDong: hopDong,
      thang,
      nam
    });
    
    if (existingMonthlyHoaDon) {
      return NextResponse.json(
        { message: `Hóa đơn tháng ${thang}/${nam} đã tồn tại` },
        { status: 400 }
      );
    }

    // Tự động tính chỉ số điện nước
    let chiSoDienBanDauValue = chiSoDienBanDau;
    let chiSoDienCuoiKyValue = chiSoDienCuoiKy;
    let chiSoNuocBanDauValue = chiSoNuocBanDau;
    let chiSoNuocCuoiKyValue = chiSoNuocCuoiKy;

    // Tìm hóa đơn gần nhất để lấy chỉ số cuối kỳ
    const lastHoaDon = await HoaDon.findOne({
      hopDong: hopDong,
      $or: [
        { nam: { $lt: nam } },
        { nam: nam, thang: { $lt: thang } }
      ]
    }).sort({ nam: -1, thang: -1 });

    if (lastHoaDon) {
      // Hóa đơn tiếp theo: lấy chỉ số cuối kỳ từ hóa đơn trước
      chiSoDienBanDauValue = lastHoaDon.chiSoDienCuoiKy;
      chiSoNuocBanDauValue = lastHoaDon.chiSoNuocCuoiKy;
    } else {
      // Hóa đơn đầu tiên: lấy chỉ số ban đầu từ hợp đồng
      chiSoDienBanDauValue = hopDongData.chiSoDienBanDau;
      chiSoNuocBanDauValue = hopDongData.chiSoNuocBanDau;
    }

    // Nếu không có chỉ số cuối kỳ từ form, sử dụng chỉ số ban đầu
    if (!chiSoDienCuoiKyValue) {
      chiSoDienCuoiKyValue = chiSoDienBanDauValue;
    }
    if (!chiSoNuocCuoiKyValue) {
      chiSoNuocCuoiKyValue = chiSoNuocBanDauValue;
    }

    // Tính số điện nước
    const soDien = chiSoDienCuoiKyValue - chiSoDienBanDauValue;
    const soNuoc = chiSoNuocCuoiKyValue - chiSoNuocBanDauValue;

    // Tính tiền điện nước
    const tienDienTinh = soDien * hopDongData.giaDien;
    const tienNuocTinh = soNuoc * hopDongData.giaNuoc;

    const tongTien = tienPhong + tienDienTinh + tienNuocTinh + (phiDichVu?.reduce((sum: number, phi: PhiDichVu) => sum + phi.gia, 0) || 0);

    hoaDonData = {
      ...hoaDonData,
      thang,
      nam,
      tienPhong,
      tienDien: tienDienTinh,
      soDien,
      chiSoDienBanDau: chiSoDienBanDauValue,
      chiSoDienCuoiKy: chiSoDienCuoiKyValue,
      tienNuoc: tienNuocTinh,
      soNuoc,
      chiSoNuocBanDau: chiSoNuocBanDauValue,
      chiSoNuocCuoiKy: chiSoNuocCuoiKyValue,
      phiDichVu: phiDichVu || [],
      tongTien,
      daThanhToan: 0,
      conLai: tongTien,
      trangThai: 'chuaThanhToan',
      hanThanhToan: new Date(nam, thang - 1, hopDongData.ngayThanhToan) // Hạn thanh toán theo ngày quy định trong hợp đồng
    };

    const hoaDon = new HoaDon(hoaDonData);
    await hoaDon.save();

    // Populate để trả về dữ liệu đầy đủ
    await hoaDon.populate([
      { path: 'hopDong', select: 'maHopDong' },
      { path: 'phong', select: 'maPhong' },
      { path: 'khachThue', select: 'hoTen soDienThoai' }
    ]);

    return NextResponse.json({
      success: true,
      data: hoaDon,
      message: 'Tạo hóa đơn thành công'
    });
  } catch (error) {
    console.error('Error creating hoa don:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Cập nhật hóa đơn
export async function PUT(request: NextRequest) {
  try {
    
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const body = await request.json();
    const {
      id,
      maHoaDon,
      hopDong,
      thang,
      nam,
      tienPhong,
      chiSoDienBanDau,
      chiSoDienCuoiKy,
      chiSoNuocBanDau,
      chiSoNuocCuoiKy,
      phiDichVu,
      daThanhToan,
      trangThai,
      hanThanhToan,
      ghiChu
    } = body;

    // Validate required fields
    if (!id) {
      return NextResponse.json(
        { message: 'Thiếu ID hóa đơn' },
        { status: 400 }
      );
    }

    // Kiểm tra hóa đơn tồn tại
    const existingHoaDon = await HoaDon.findById(id);
    if (!existingHoaDon) {
      return NextResponse.json(
        { message: 'Hóa đơn không tồn tại' },
        { status: 404 }
      );
    }

    // Kiểm tra hợp đồng tồn tại
    const hopDongData = await HopDong.findById(hopDong);
    if (!hopDongData) {
      return NextResponse.json(
        { message: 'Hợp đồng không tồn tại' },
        { status: 404 }
      );
    }

    // Tính số điện nước
    const soDien = chiSoDienCuoiKy - chiSoDienBanDau;
    const soNuoc = chiSoNuocCuoiKy - chiSoNuocBanDau;

    // Tính tiền điện nước
    const tienDienTinh = soDien * hopDongData.giaDien;
    const tienNuocTinh = soNuoc * hopDongData.giaNuoc;

    const tongTien = tienPhong + tienDienTinh + tienNuocTinh + (phiDichVu?.reduce((sum: number, phi: PhiDichVu) => sum + phi.gia, 0) || 0);
    const conLai = tongTien - daThanhToan;

    // Cập nhật hóa đơn
    const updatedHoaDon = await HoaDon.findByIdAndUpdate(
      id,
      {
        maHoaDon,
        hopDong,
        thang,
        nam,
        tienPhong,
        tienDien: tienDienTinh,
        soDien,
        chiSoDienBanDau,
        chiSoDienCuoiKy,
        tienNuoc: tienNuocTinh,
        soNuoc,
        chiSoNuocBanDau,
        chiSoNuocCuoiKy,
        phiDichVu: phiDichVu || [],
        tongTien,
        daThanhToan,
        conLai,
        trangThai,
        hanThanhToan: new Date(hanThanhToan),
        ghiChu
      },
      { new: true }
    ).populate([
      { path: 'hopDong', select: 'maHopDong' },
      { path: 'phong', select: 'maPhong' },
      { path: 'khachThue', select: 'hoTen soDienThoai' }
    ]);

    return NextResponse.json({
      success: true,
      data: updatedHoaDon,
      message: 'Cập nhật hóa đơn thành công'
    });
  } catch (error) {
    console.error('Error updating hoa don:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    });
    return NextResponse.json(
      { message: 'Internal server error', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// DELETE - Xóa hóa đơn
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { message: 'Thiếu ID hóa đơn' },
        { status: 400 }
      );
    }

    const deletedHoaDon = await HoaDon.findByIdAndDelete(id);
    if (!deletedHoaDon) {
      return NextResponse.json(
        { message: 'Hóa đơn không tồn tại' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Xóa hóa đơn thành công'
    });
  } catch (error) {
    console.error('Error deleting hoa don:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}