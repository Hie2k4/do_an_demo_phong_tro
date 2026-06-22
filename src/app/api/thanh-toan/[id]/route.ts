import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import ThanhToan from '@/models/ThanhToan';
import HoaDon from '@/models/HoaDon';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

// PUT - Cập nhật thanh toán
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    const { id } = await params;
    const body = await request.json();
    const { hoaDonId, soTien, phuongThuc, thongTinChuyenKhoan, ngayThanhToan, ghiChu, anhBienLai } = body;

    if (!hoaDonId || !soTien || !phuongThuc) {
      return NextResponse.json({ message: 'Thiếu thông tin bắt buộc' }, { status: 400 });
    }

    const thanhToanHienTai = await ThanhToan.findById(id);
    if (!thanhToanHienTai) {
      return NextResponse.json({ message: 'Thanh toán không tồn tại' }, { status: 404 });
    }

    const hoaDon = await HoaDon.findById(hoaDonId);
    if (!hoaDon) {
      return NextResponse.json({ message: 'Hóa đơn không tồn tại' }, { status: 404 });
    }

    // Hoàn lại số tiền cũ trước khi cập nhật
    const hoaDonCu = await HoaDon.findById(thanhToanHienTai.hoaDon);
    if (hoaDonCu) {
      hoaDonCu.daThanhToan -= thanhToanHienTai.soTien;
      hoaDonCu.conLai = hoaDonCu.tongTien - hoaDonCu.daThanhToan;
      if (hoaDonCu.conLai <= 0) hoaDonCu.trangThai = 'daThanhToan';
      else if (hoaDonCu.daThanhToan > 0) hoaDonCu.trangThai = 'daThanhToanMotPhan';
      else hoaDonCu.trangThai = 'chuaThanhToan';
      await hoaDonCu.save();
    }

    if (soTien > hoaDon.conLai) {
      return NextResponse.json({ message: 'Số tiền thanh toán không được vượt quá số tiền còn lại' }, { status: 400 });
    }

    if (phuongThuc === 'chuyenKhoan' && !thongTinChuyenKhoan) {
      return NextResponse.json({ message: 'Thông tin chuyển khoản là bắt buộc' }, { status: 400 });
    }

    thanhToanHienTai.hoaDon = hoaDonId;
    thanhToanHienTai.soTien = soTien;
    thanhToanHienTai.phuongThuc = phuongThuc;
    thanhToanHienTai.thongTinChuyenKhoan = phuongThuc === 'chuyenKhoan' ? thongTinChuyenKhoan : undefined;
    thanhToanHienTai.ngayThanhToan = ngayThanhToan ? new Date(ngayThanhToan) : new Date();
    thanhToanHienTai.ghiChu = ghiChu;
    thanhToanHienTai.anhBienLai = anhBienLai;
    await thanhToanHienTai.save();

    hoaDon.daThanhToan += soTien;
    hoaDon.conLai = hoaDon.tongTien - hoaDon.daThanhToan;
    if (hoaDon.conLai <= 0) hoaDon.trangThai = 'daThanhToan';
    else if (hoaDon.daThanhToan > 0) hoaDon.trangThai = 'daThanhToanMotPhan';
    await hoaDon.save();

    // Lấy dữ liệu đầy đủ bằng aggregation pipeline
    const mongooseModule = await import('mongoose');
    const pipeline: any[] = [
      {
        $match: { _id: thanhToanHienTai._id }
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
            tongTien: '$hoaDon_data.tongTien'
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
    const responseData = resultData.length > 0 ? resultData[0] : thanhToanHienTai;

    return NextResponse.json({ success: true, data: responseData, message: 'Cập nhật thanh toán thành công' });
  } catch (error) {
    console.error('Error updating thanh toan:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - Xóa thanh toán
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    const { id } = await params;

    const thanhToan = await ThanhToan.findById(id);
    if (!thanhToan) {
      return NextResponse.json({ message: 'Thanh toán không tồn tại' }, { status: 404 });
    }

    const hoaDon = await HoaDon.findById(thanhToan.hoaDon);
    if (hoaDon) {
      hoaDon.daThanhToan -= thanhToan.soTien;
      hoaDon.conLai = hoaDon.tongTien - hoaDon.daThanhToan;
      if (hoaDon.conLai <= 0) hoaDon.trangThai = 'daThanhToan';
      else if (hoaDon.daThanhToan > 0) hoaDon.trangThai = 'daThanhToanMotPhan';
      else hoaDon.trangThai = 'chuaThanhToan';
      await hoaDon.save();
    }

    await ThanhToan.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Xóa thanh toán thành công' });
  } catch (error) {
    console.error('Error deleting thanh toan:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
