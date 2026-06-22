import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import HoaDon from '@/models/HoaDon';
import HopDong from '@/models/HopDong';
import KhachThue from '@/models/KhachThue';
import Phong from '@/models/Phong';
import mongoose from 'mongoose';
import { sendZNS, ZALO_ZNS_TEMPLATES, ZaloConfig } from '@/lib/zalo';
void [HoaDon, HopDong, KhachThue, Phong];

const SettingsSchema = new mongoose.Schema({ key: String, value: mongoose.Schema.Types.Mixed });
const Settings = mongoose.models.Settings || mongoose.model('Settings', SettingsSchema);

async function getZaloConfig(): Promise<Partial<ZaloConfig> | null> {
  try {
    const record = await Settings.findOne({ key: 'zalo_config' });
    return record?.value || null;
  } catch { return null; }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (session.user.role === 'nhanVien') return NextResponse.json({ message: 'Không có quyền' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { type = 'all' } = body;

    await dbConnect();

    // Lấy config từ DB (hoặc fallback env)
    const dbConfig = await getZaloConfig();

    const summary = {
      overdue: { sent: 0, failed: 0, errors: [] as string[] },
      expiring: { sent: 0, failed: 0, errors: [] as string[] },
    };

    // ── 1. Hóa đơn quá hạn ──────────────────────────────
    if (type === 'all' || type === 'overdue') {
      const templateId = dbConfig?.templateIdHoaDon || process.env.ZALO_ZNS_TEMPLATE_ID_HOA_DON || '';
      if (!templateId) {
        summary.overdue.errors.push('Chưa cấu hình Template ID hóa đơn');
      } else {
        const invoices = await HoaDon.find({
          hanThanhToan: { $lt: new Date() },
          trangThai: { $in: ['chuaThanhToan', 'daThanhToanMotPhan'] },
        }).populate('khachThue', 'hoTen soDienThoai')
          .populate('phong', 'maPhong');

        for (const inv of invoices) {
          const kt = inv.khachThue as any;
          if (!kt?.soDienThoai) continue;
          const tpl = ZALO_ZNS_TEMPLATES.hoaDonQuaHan(
            kt.hoTen, inv.maHoaDon, (inv.phong as any)?.maPhong || 'N/A',
            inv.conLai, inv.hanThanhToan
          );
          const res = await sendZNS(kt.soDienThoai, templateId, tpl.templateData, dbConfig || undefined);
          if (res.success) summary.overdue.sent++;
          else { summary.overdue.failed++; summary.overdue.errors.push(`${kt.hoTen}: ${res.message}`); }
        }
      }
    }

    // ── 2. Hợp đồng sắp hết hạn ─────────────────────────
    if (type === 'all' || type === 'expiring') {
      const templateId = dbConfig?.templateIdHopDong || process.env.ZALO_ZNS_TEMPLATE_ID_HOP_DONG || '';
      if (!templateId) {
        summary.expiring.errors.push('Chưa cấu hình Template ID hợp đồng');
      } else {
        const nextMonth = new Date();
        nextMonth.setDate(nextMonth.getDate() + 30);
        const contracts = await HopDong.find({
          ngayKetThuc: { $lte: nextMonth },
          trangThai: 'hoatDong',
        }).populate('nguoiDaiDien', 'hoTen soDienThoai')
          .populate('phong', 'maPhong');

        for (const contract of contracts) {
          const nd = contract.nguoiDaiDien as any;
          if (!nd?.soDienThoai) continue;
          const daysLeft = Math.ceil((new Date(contract.ngayKetThuc).getTime() - Date.now()) / 86400000);
          const tpl = ZALO_ZNS_TEMPLATES.hopDongSapHetHan(
            nd.hoTen, contract.maHopDong, (contract.phong as any)?.maPhong || 'N/A',
            contract.ngayKetThuc, daysLeft
          );
          const res = await sendZNS(nd.soDienThoai, templateId, tpl.templateData, dbConfig || undefined);
          if (res.success) summary.expiring.sent++;
          else { summary.expiring.failed++; summary.expiring.errors.push(`${nd.hoTen}: ${res.message}`); }
        }
      }
    }

    const totalSent = summary.overdue.sent + summary.expiring.sent;
    const totalFailed = summary.overdue.failed + summary.expiring.failed;
    return NextResponse.json({
      success: true,
      message: `Đã gửi ${totalSent} Zalo ZNS thành công${totalFailed > 0 ? `, ${totalFailed} thất bại` : ''}`,
      data: summary,
    });
  } catch (err) {
    console.error('Error auto Zalo:', err);
    return NextResponse.json({ message: 'Lỗi gửi Zalo tự động' }, { status: 500 });
  }
}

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
    const expiringCount = await HopDong.countDocuments({ ngayKetThuc: { $lte: nextMonth }, trangThai: 'hoatDong' });

    const dbConfig = await getZaloConfig();
    const isConfigured = !!(
      (dbConfig?.accessToken || process.env.ZALO_OA_ACCESS_TOKEN) &&
      (dbConfig?.templateIdHoaDon || process.env.ZALO_ZNS_TEMPLATE_ID_HOA_DON)
    );

    return NextResponse.json({
      success: true,
      data: {
        overdueInvoices: overdueCount,
        expiringContracts: expiringCount,
        totalWillSend: overdueCount + expiringCount,
        isConfigured,
      },
    });
  } catch {
    return NextResponse.json({ message: 'Lỗi' }, { status: 500 });
  }
}
