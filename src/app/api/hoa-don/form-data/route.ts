import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectToDatabase from '@/lib/mongodb';
import HopDong from '@/models/HopDong';
import Phong from '@/models/Phong';
import KhachThue from '@/models/KhachThue';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const phongList = await Phong.find()
      .select('maPhong toaNha tang dienTich giaThue trangThai')
      .sort({ maPhong: 1 });

    const khachThueList = await KhachThue.find()
      .select('hoTen soDienThoai email trangThai')
      .sort({ hoTen: 1 });

    const hopDongList = await HopDong.find({ trangThai: 'hoatDong' })
      .select('maHopDong phong nguoiDaiDien giaThue giaDien giaNuoc phiDichVu ngayThanhToan trangThai chiSoDienBanDau chiSoNuocBanDau ngayBatDau ngayKetThuc')
      .sort({ maHopDong: 1 });

    return NextResponse.json({
      success: true,
      data: { hopDongList, phongList, khachThueList },
    });
  } catch (error) {
    console.error('Error fetching form data:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
