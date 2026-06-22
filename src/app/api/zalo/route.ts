import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import KhachThue from '@/models/KhachThue';
import { sendZNS, sendOAMessage, ZALO_ZNS_TEMPLATES } from '@/lib/zalo';
import { z } from 'zod';
import mongoose from 'mongoose';

const zaloSchema = z.object({
  // Gửi tới danh sách khachThueId
  khachThueIds: z.array(z.string()).min(1, 'Phải có ít nhất 1 người nhận'),
  // Loại thông báo
  loai: z.enum(['thongBaoChung', 'hoaDonQuaHan', 'hopDongSapHetHan']),
  // Nội dung (cho thongBaoChung)
  noiDung: z.string().optional(),
  // Data cho template cụ thể
  templateData: z.record(z.string(), z.unknown()).optional(),
  // Phương thức: zns hoặc oa
  phuongThuc: z.enum(['zns', 'oa']).default('zns'),
});

// POST /api/zalo — Gửi Zalo notification
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (session.user.role === 'nhanVien') {
      return NextResponse.json({ message: 'Bạn không có quyền gửi thông báo Zalo' }, { status: 403 });
    }

    const body = await request.json();
    const validated = zaloSchema.parse(body);

    await dbConnect();

    const khachThues = await KhachThue.find({
      _id: { $in: validated.khachThueIds },
    }).select('hoTen soDienThoai');

    if (khachThues.length === 0) {
      return NextResponse.json({ message: 'Không tìm thấy khách thuê' }, { status: 404 });
    }

    const results = await Promise.all(
      khachThues.map(async (kt) => {
        try {
          if (validated.phuongThuc === 'zns') {
            // ZNS - gửi theo SĐT
            let templateId = '';
            let templateData: Record<string, string> = {};

            const td = validated.templateData || {};
            const getText = (key: string) => String(td[key] ?? '');
            const getNumber = (key: string) => Number(td[key] ?? 0);
            switch (validated.loai) {
              case 'hoaDonQuaHan': {
                const t = ZALO_ZNS_TEMPLATES.hoaDonQuaHan(
                  kt.hoTen, getText('maHoaDon'), getText('maPhong'),
                  getNumber('soTien'), new Date(getText('hanThanhToan') || Date.now())
                );
                templateId = t.templateId;
                templateData = t.templateData;
                break;
              }
              case 'hopDongSapHetHan': {
                const t = ZALO_ZNS_TEMPLATES.hopDongSapHetHan(
                  kt.hoTen, getText('maHopDong'), getText('maPhong'),
                  new Date(getText('ngayHetHan') || Date.now()), Number.parseInt(getText('soNgay') || '0', 10)
                );
                templateId = t.templateId;
                templateData = t.templateData;
                break;
              }
              default: {
                const t = ZALO_ZNS_TEMPLATES.thongBaoChung(kt.hoTen, validated.noiDung || '');
                templateId = t.templateId;
                templateData = t.templateData;
              }
            }

            if (!templateId) {
              return {
                khachThue: kt.hoTen,
                phone: kt.soDienThoai,
                success: false,
                message: 'Chưa cấu hình ZALO_ZNS_TEMPLATE_ID trong .env.local',
              };
            }

            const result = await sendZNS(kt.soDienThoai, templateId, templateData);
            return { khachThue: kt.hoTen, phone: kt.soDienThoai, ...result };

          } else {
            // OA Message - gửi cho người đã follow
            // Cần Zalo User ID (lưu trong profile khách thuê)
            const zaloUserId = (kt as { zaloUserId?: string }).zaloUserId;
            if (!zaloUserId) {
              return {
                khachThue: kt.hoTen,
                success: false,
                message: 'Khách thuê chưa có Zalo User ID (chưa follow OA)',
              };
            }

            let text = validated.noiDung || 'Thông báo từ hệ thống';
            const td = validated.templateData || {};
            const getText = (key: string) => String(td[key] ?? '');
            const getNumber = (key: string) => Number(td[key] ?? 0);

            switch (validated.loai) {
              case 'hoaDonQuaHan':
                text = `Xin chào ${kt.hoTen}! Hóa đơn ${getText('maHoaDon')} phòng ${getText('maPhong')} đã quá hạn thanh toán. Số tiền còn lại: ${getNumber('soTien').toLocaleString('vi-VN')}đ. Vui lòng thanh toán sớm.`;
                break;
              case 'hopDongSapHetHan':
                text = `Xin chào ${kt.hoTen}! Hợp đồng ${getText('maHopDong')} phòng ${getText('maPhong')} sẽ hết hạn vào ngày ${new Date(getText('ngayHetHan') || Date.now()).toLocaleDateString('vi-VN')} (còn ${getText('soNgay')} ngày). Vui lòng liên hệ quản lý để gia hạn.`;
                break;
            }

            const result = await sendOAMessage(zaloUserId, text);
            return { khachThue: kt.hoTen, ...result };
          }
        } catch (err) {
          return {
            khachThue: kt.hoTen,
            success: false,
            message: err instanceof Error ? err.message : 'Lỗi không xác định',
          };
        }
      })
    );

    const successCount = results.filter(r => r.success).length;
    return NextResponse.json({
      success: true,
      message: `Đã gửi Zalo ${successCount}/${results.length} thành công`,
      data: { total: results.length, success: successCount, failed: results.length - successCount, results },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ message: err.issues[0]?.message || 'Dữ liệu không hợp lệ' }, { status: 400 });
    }
    console.error('Error sending Zalo:', err);
    return NextResponse.json({ message: 'Lỗi khi gửi Zalo' }, { status: 500 });
  }
}

// GET /api/zalo?phone=0xxx&test=1 — Test gửi ZNS
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const phone = searchParams.get('phone');
    if (!phone) return NextResponse.json({ message: 'Cần truyền ?phone=0xxx' }, { status: 400 });

    // Read config from DB
    await dbConnect();
    const Settings = mongoose.models.Settings || mongoose.model('Settings', new mongoose.Schema({ key: String, value: mongoose.Schema.Types.Mixed }));
    const record = await Settings.findOne({ key: 'zalo_config' });
    const dbConfig = record?.value || {};

    const templateId = dbConfig.templateIdThongBao || process.env.ZALO_ZNS_TEMPLATE_ID_THONG_BAO || '';
    if (!templateId) {
      return NextResponse.json({ success: false, message: 'Chưa cấu hình Template ID thông báo. Vào Cài đặt Zalo để nhập.' });
    }

    const result = await sendZNS(phone, templateId, {
      ten_khach: 'Khach test',
      noi_dung: `Test Zalo ZNS luc ${new Date().toLocaleString('vi-VN')}`,
    }, dbConfig);

    return NextResponse.json({ success: result.success, message: result.message, data: result });
  } catch (err) {
    console.error('Zalo test error:', err);
    return NextResponse.json({ message: 'Lỗi test Zalo' }, { status: 500 });
  }
}
