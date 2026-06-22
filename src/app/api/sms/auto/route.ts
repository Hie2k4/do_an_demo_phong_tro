import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import ThongBao from '@/models/ThongBao';
import ToaNha from '@/models/ToaNha';
import NguoiDung from '@/models/NguoiDung';
import SuCo from '@/models/SuCo';
import ThanhToan from '@/models/ThanhToan';
import Phong from '@/models/Phong';
import HoaDon from '@/models/HoaDon';
import HopDong from '@/models/HopDong';
import KhachThue from '@/models/KhachThue';
import { sendSMS, SMS_TEMPLATES } from '@/lib/sms';
// Force model registration
void [Phong, KhachThue, HoaDon, HopDong, ThanhToan, SuCo, NguoiDung, ToaNha, ThongBao];

/**
 * POST /api/sms/auto
 * Tự động gửi SMS nhắc nhở:
 * - Hóa đơn quá hạn
 * - Hợp đồng sắp hết hạn (trong 30 ngày)
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (session.user.role === 'nhanVien') {
      return NextResponse.json({ message: 'Không có quyền' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { type = 'all' } = body; // 'all' | 'overdue' | 'expiring'

    await dbConnect();

    const summary = { overdue: { sent: 0, failed: 0 }, expiring: { sent: 0, failed: 0 } };

    // ── 1. SMS hóa đơn quá hạn ──────────────────────────────
    if (type === 'all' || type === 'overdue') {
      const overdueInvoices = await HoaDon.find({
        hanThanhToan: { $lt: new Date() },
        trangThai: { $in: ['chuaThanhToan', 'daThanhToanMotPhan'] },
      })
        .populate('khachThue', 'hoTen soDienThoai')
        .populate('phong', 'maPhong');

      for (const invoice of overdueInvoices) {
        const kt = invoice.khachThue as any;
        const phong = invoice.phong as any;
        if (!kt?.soDienThoai) continue;

        const content = SMS_TEMPLATES.hoaDonQuaHan(
          kt.hoTen,
          invoice.maHoaDon,
          invoice.conLai,
          phong?.maPhong || 'N/A'
        );
        const result = await sendSMS(kt.soDienThoai, content);
        if (result.success) summary.overdue.sent++;
        else summary.overdue.failed++;
      }
    }

    // ── 2. SMS hợp đồng sắp hết hạn ─────────────────────────
    if (type === 'all' || type === 'expiring') {
      const nextMonth = new Date();
      nextMonth.setDate(nextMonth.getDate() + 30);

      const expiringContracts = await HopDong.find({
        ngayKetThuc: { $lte: nextMonth },
        trangThai: 'hoatDong',
      }).populate('nguoiDaiDien', 'hoTen soDienThoai');

      for (const contract of expiringContracts) {
        const nguoiDaiDien = contract.nguoiDaiDien as any;
        if (!nguoiDaiDien?.soDienThoai) continue;

        const daysLeft = Math.ceil(
          (new Date(contract.ngayKetThuc).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        );
        const ngayHetHan = new Date(contract.ngayKetThuc).toLocaleDateString('vi-VN');

        const content = SMS_TEMPLATES.hopDongSapHetHan(
          nguoiDaiDien.hoTen,
          contract.maHopDong,
          ngayHetHan,
          daysLeft
        );
        const result = await sendSMS(nguoiDaiDien.soDienThoai, content);
        if (result.success) summary.expiring.sent++;
        else summary.expiring.failed++;
      }
    }

    const totalSent = summary.overdue.sent + summary.expiring.sent;
    const totalFailed = summary.overdue.failed + summary.expiring.failed;

    return NextResponse.json({
      success: true,
      message: `Đã gửi ${totalSent} SMS, thất bại ${totalFailed}`,
      data: summary,
    });
  } catch (error) {
    console.error('Error in auto SMS:', error);
    return NextResponse.json({ message: 'Lỗi gửi SMS tự động' }, { status: 500 });
  }
}

// GET /api/sms/auto - Thống kê sẽ cần gửi bao nhiêu SMS
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    await dbConnect();

    const overdueCount = await HoaDon.countDocuments({
      hanThanhToan: { $lt: new Date() },
      trangThai: { $in: ['chuaThanhToan', 'daThanhToanMotPhan'] },
    });

    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);
    const expiringCount = await HopDong.countDocuments({
      ngayKetThuc: { $lte: nextMonth },
      trangThai: 'hoatDong',
    });

    return NextResponse.json({
      success: true,
      data: {
        overdueInvoices: overdueCount,
        expiringContracts: expiringCount,
        totalWillSend: overdueCount + expiringCount,
      },
    });
  } catch (error) {
    return NextResponse.json({ message: 'Lỗi' }, { status: 500 });
  }
}
