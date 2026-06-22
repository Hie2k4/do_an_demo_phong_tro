import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import KhachThue from '@/models/KhachThue';
import { sendSMS, sendSMSBatch, SMS_TEMPLATES } from '@/lib/sms';
import { z } from 'zod';

const smsSchema = z.object({
  // Gửi tới danh sách khachThueId hoặc số điện thoại trực tiếp
  khachThueIds: z.array(z.string()).optional(),
  phones: z.array(z.string()).optional(),
  // Nội dung: dùng template hoặc nội dung tuỳ chỉnh
  templateType: z.enum(['thongBaoChung', 'hoaDonMoi', 'hoaDonQuaHan', 'hopDongSapHetHan']).optional(),
  noiDung: z.string().min(1).max(500).optional(),
  // Data cho template
  templateData: z.record(z.any()).optional(),
}).refine(
  (d) => (d.khachThueIds && d.khachThueIds.length > 0) || (d.phones && d.phones.length > 0),
  { message: 'Phải cung cấp khachThueIds hoặc phones' }
).refine(
  (d) => d.templateType || (d.noiDung && d.noiDung.trim().length > 0),
  { message: 'Phải cung cấp templateType hoặc noiDung' }
);

// POST /api/sms - Gửi SMS
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role === 'nhanVien') {
      return NextResponse.json({ message: 'Bạn không có quyền gửi SMS' }, { status: 403 });
    }

    const body = await request.json();
    const validated = smsSchema.parse(body);

    await dbConnect();

    // Lấy số điện thoại từ khachThueIds
    let phones: { phone: string; name: string }[] = [];

    if (validated.khachThueIds && validated.khachThueIds.length > 0) {
      const khachThues = await KhachThue.find({
        _id: { $in: validated.khachThueIds },
      }).select('hoTen soDienThoai');

      phones = khachThues.map(k => ({
        phone: k.soDienThoai,
        name: k.hoTen,
      }));
    } else if (validated.phones) {
      phones = validated.phones.map(p => ({ phone: p, name: 'Khách hàng' }));
    }

    if (phones.length === 0) {
      return NextResponse.json({ message: 'Không tìm thấy số điện thoại hợp lệ' }, { status: 400 });
    }

    // Tạo nội dung SMS
    const results = await Promise.all(
      phones.map(async ({ phone, name }) => {
        let content = '';

        if (validated.templateType) {
          const td = validated.templateData || {};
          switch (validated.templateType) {
            case 'thongBaoChung':
              content = SMS_TEMPLATES.thongBaoChung(name, td.noiDung || validated.noiDung || '');
              break;
            case 'hoaDonMoi':
              content = SMS_TEMPLATES.hoaDonMoi(name, td.thang, td.nam, td.soTien, td.maPhong);
              break;
            case 'hoaDonQuaHan':
              content = SMS_TEMPLATES.hoaDonQuaHan(name, td.maHoaDon, td.soTienConLai, td.maPhong);
              break;
            case 'hopDongSapHetHan':
              content = SMS_TEMPLATES.hopDongSapHetHan(name, td.maHopDong, td.ngayHetHan, td.soNgay);
              break;

            default:
              content = SMS_TEMPLATES.thongBaoChung(name, validated.noiDung || '');
          }
        } else {
          content = SMS_TEMPLATES.thongBaoChung(name, validated.noiDung || '');
        }

        return sendSMS(phone, content);
      })
    );

    const successCount = results.filter(r => r.success).length;
    const failedCount = results.length - successCount;

    return NextResponse.json({
      success: true,
      message: `Đã gửi ${successCount}/${phones.length} SMS thành công`,
      data: {
        total: phones.length,
        success: successCount,
        failed: failedCount,
        results,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: error.errors[0].message }, { status: 400 });
    }
    console.error('Error sending SMS:', error);
    return NextResponse.json({ message: 'Lỗi khi gửi SMS' }, { status: 500 });
  }
}

// GET /api/sms/test?phone=0xxxxxxxxx - Test gửi SMS
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ message: 'Admin only' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const phone = searchParams.get('phone');

    if (!phone) {
      return NextResponse.json({ message: 'Cần truyền ?phone=0xxxxxxxxx' }, { status: 400 });
    }

    const result = await sendSMS(phone, `[Test] He thong phong tro dang hoat dong binh thuong. ${new Date().toLocaleString('vi-VN')}`);

    return NextResponse.json({
      success: result.success,
      message: result.message,
      data: result,
    });
  } catch (error) {
    return NextResponse.json({ message: 'Lỗi test SMS' }, { status: 500 });
  }
}
