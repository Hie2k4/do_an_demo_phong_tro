import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import mongoose from 'mongoose';

const SettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed },
  updatedAt: { type: Date, default: Date.now },
});
const Settings = mongoose.models.Settings || mongoose.model('Settings', SettingsSchema);

const ZALO_KEY = 'zalo_config';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ message: 'Admin only' }, { status: 403 });
    }
    await dbConnect();
    const record = await Settings.findOne({ key: ZALO_KEY });
    const data = record?.value || {};
    return NextResponse.json({
      success: true,
      data: {
        accessToken: data.accessToken ? `${data.accessToken.slice(0, 8)}••••${data.accessToken.slice(-4)}` : '',
        hasAccessToken: !!data.accessToken,
        templateIdHoaDon: data.templateIdHoaDon || '',
        templateIdHopDong: data.templateIdHopDong || '',
        templateIdThongBao: data.templateIdThongBao || '',
        oaName: data.oaName || '',
        isActive: !!(data.accessToken && data.templateIdHoaDon),
      },
    });
  } catch {
    return NextResponse.json({ message: 'Lỗi server' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ message: 'Admin only' }, { status: 403 });
    }
    const body = await request.json();
    await dbConnect();
    const existing = await Settings.findOne({ key: ZALO_KEY });
    const current = existing?.value || {};
    const newData = {
      ...current,
      ...(body.accessToken && !body.accessToken.includes('••••') ? { accessToken: body.accessToken.trim() } : {}),
      templateIdHoaDon: body.templateIdHoaDon ?? current.templateIdHoaDon ?? '',
      templateIdHopDong: body.templateIdHopDong ?? current.templateIdHopDong ?? '',
      templateIdThongBao: body.templateIdThongBao ?? current.templateIdThongBao ?? '',
      oaName: body.oaName ?? current.oaName ?? '',
    };
    await Settings.findOneAndUpdate(
      { key: ZALO_KEY },
      { key: ZALO_KEY, value: newData },
      { upsert: true, new: true }
    );
    return NextResponse.json({ success: true, message: 'Đã lưu cấu hình Zalo' });
  } catch {
    return NextResponse.json({ message: 'Lỗi khi lưu' }, { status: 500 });
  }
}
