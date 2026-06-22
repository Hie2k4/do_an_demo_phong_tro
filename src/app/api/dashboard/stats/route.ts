import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import Phong from '@/models/Phong';
import HoaDon from '@/models/HoaDon';
import SuCo from '@/models/SuCo';
import HopDong from '@/models/HopDong';
import ThanhToan from '@/models/ThanhToan';
import KhachThue from '@/models/KhachThue';
import NguoiDung from '@/models/NguoiDung';
import ToaNha from '@/models/ToaNha';
// Force model registration to prevent MissingSchemaError on nested populate
void [Phong, HoaDon, SuCo, HopDong, ThanhToan, KhachThue, NguoiDung, ToaNha];

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const startOfMonth = new Date(currentYear, currentMonth - 1, 1);
    const endOfMonth = new Date(currentYear, currentMonth, 0, 23, 59, 59);
    const startOfYear = new Date(currentYear, 0, 1);
    const endOfYear = new Date(currentYear, 11, 31, 23, 59, 59);
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const nextMonth30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // ── Stats counts ──────────────────────────────────────
    const [
      tongSoPhong, phongTrong, phongDangThue, phongBaoTri,
      hoaDonSapDenHan, suCoCanXuLy, hopDongSapHetHan,
      doanhThuThangAgg, doanhThuNamAgg,
    ] = await Promise.all([
      Phong.countDocuments(),
      Phong.countDocuments({ trangThai: 'trong' }),
      Phong.countDocuments({ trangThai: 'dangThue' }),
      Phong.countDocuments({ trangThai: 'baoTri' }),
      HoaDon.countDocuments({
        hanThanhToan: { $lte: nextWeek },
        trangThai: { $in: ['chuaThanhToan', 'daThanhToanMotPhan'] },
      }),
      SuCo.countDocuments({ trangThai: { $in: ['moi', 'dangXuLy'] } }),
      HopDong.countDocuments({ ngayKetThuc: { $lte: nextMonth30 }, trangThai: 'hoatDong' }),
      ThanhToan.aggregate([
        { $match: { ngayThanhToan: { $gte: startOfMonth, $lte: endOfMonth } } },
        { $group: { _id: null, total: { $sum: '$soTien' } } },
      ]),
      ThanhToan.aggregate([
        { $match: { ngayThanhToan: { $gte: startOfYear, $lte: endOfYear } } },
        { $group: { _id: null, total: { $sum: '$soTien' } } },
      ]),
    ]);

    // ── Recent Activities (thật từ DB) ─────────────────────
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [recentThanhToan, recentSuCo, recentHopDong, recentHoaDonQuaHan] = await Promise.all([
      // Thanh toán gần đây
      ThanhToan.find({ ngayThanhToan: { $gte: last7Days } })
        .sort({ ngayThanhToan: -1 })
        .limit(5)
        .populate({ path: 'hoaDon', select: 'maHoaDon tongTien phong', populate: { path: 'phong', select: 'maPhong' } }),

      // Sự cố gần đây
      SuCo.find({ ngayBaoCao: { $gte: last7Days } })
        .sort({ ngayBaoCao: -1 })
        .limit(5)
        .populate('phong', 'maPhong')
        .populate('khachThue', 'hoTen'),

      // Hợp đồng mới
      HopDong.find({ ngayTao: { $gte: last7Days } })
        .sort({ ngayTao: -1 })
        .limit(5)
        .populate('phong', 'maPhong')
        .populate('nguoiDaiDien', 'hoTen'),

      // Hóa đơn quá hạn
      HoaDon.find({
        hanThanhToan: { $lt: now },
        trangThai: { $in: ['chuaThanhToan', 'daThanhToanMotPhan'] },
      })
        .sort({ hanThanhToan: -1 })
        .limit(3)
        .populate('phong', 'maPhong')
        .populate('khachThue', 'hoTen'),
    ]);

    // Format activities
    const activities: Array<{
      id: string;
      type: 'thanhToan' | 'suCo' | 'hopDong' | 'hoaDonQuaHan';
      title: string;
      description: string;
      time: Date;
      badge: 'success' | 'warning' | 'error' | 'info';
    }> = [];

    recentThanhToan.forEach((tt: any) => {
      const phongName = tt.hoaDon?.phong?.maPhong || tt.hoaDon?.maHoaDon || 'N/A';
      activities.push({
        id: tt._id.toString(),
        type: 'thanhToan',
        title: 'Thanh toán thành công',
        description: `Phòng ${phongName} — ${new Intl.NumberFormat('vi-VN').format(tt.soTien)}đ`,
        time: tt.ngayThanhToan,
        badge: 'success',
      });
    });

    recentSuCo.forEach((sc: any) => {
      activities.push({
        id: sc._id.toString(),
        type: 'suCo',
        title: `Sự cố: ${sc.tieuDe}`,
        description: `Phòng ${sc.phong?.maPhong || 'N/A'} — ${sc.khachThue?.hoTen || 'N/A'}`,
        time: sc.ngayBaoCao,
        badge: sc.mucDoUuTien === 'khancap' ? 'error' : 'warning',
      });
    });

    recentHopDong.forEach((hd: any) => {
      activities.push({
        id: hd._id.toString(),
        type: 'hopDong',
        title: 'Hợp đồng mới',
        description: `Phòng ${hd.phong?.maPhong || 'N/A'} — ${hd.nguoiDaiDien?.hoTen || 'N/A'}`,
        time: hd.ngayTao,
        badge: 'info',
      });
    });

    recentHoaDonQuaHan.forEach((hd: any) => {
      activities.push({
        id: hd._id.toString(),
        type: 'hoaDonQuaHan',
        title: 'Hóa đơn quá hạn',
        description: `Phòng ${hd.phong?.maPhong || 'N/A'} — ${hd.khachThue?.hoTen || 'N/A'}`,
        time: hd.hanThanhToan,
        badge: 'error',
      });
    });

    // Sort by time desc, keep top 8
    activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    const recentActivities = activities.slice(0, 8);

    return NextResponse.json({
      success: true,
      data: {
        tongSoPhong,
        phongTrong,
        phongDangThue,
        phongBaoTri,
        doanhThuThang: doanhThuThangAgg[0]?.total || 0,
        doanhThuNam: doanhThuNamAgg[0]?.total || 0,
        hoaDonSapDenHan,
        suCoCanXuLy,
        hopDongSapHetHan,
        recentActivities,
      },
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
