/**
 * Zalo ZNS Service
 * Config được đọc từ DB (cài đặt trong UI) HOẶC từ .env.local
 * Ưu tiên: DB config > .env.local
 */

export interface ZaloResult {
  success: boolean;
  message: string;
  error?: string;
  zaloMessageId?: string;
  phone?: string;
}

interface ZaloApiResponse {
  error?: number;
  message?: string;
  data?: {
    msg_id?: string;
    message_id?: string;
  };
}

export interface ZaloBatchResult {
  total: number;
  success: number;
  failed: number;
  results: ZaloResult[];
}

export interface ZaloConfig {
  accessToken: string;
  templateIdHoaDon: string;
  templateIdHopDong: string;
  templateIdThongBao: string;
  oaName?: string;
}

// Normalize phone to 84xxxxxxxxx
function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('84')) return digits;
  if (digits.startsWith('0')) return '84' + digits.slice(1);
  return '84' + digits;
}

// Lấy config: ưu tiên tham số truyền vào (từ DB), fallback env
function resolveConfig(override?: Partial<ZaloConfig>): ZaloConfig | null {
  const accessToken = override?.accessToken || process.env.ZALO_OA_ACCESS_TOKEN || '';
  if (!accessToken) return null;
  return {
    accessToken,
    templateIdHoaDon: override?.templateIdHoaDon || process.env.ZALO_ZNS_TEMPLATE_ID_HOA_DON || '',
    templateIdHopDong: override?.templateIdHopDong || process.env.ZALO_ZNS_TEMPLATE_ID_HOP_DONG || '',
    templateIdThongBao: override?.templateIdThongBao || process.env.ZALO_ZNS_TEMPLATE_ID_THONG_BAO || '',
    oaName: override?.oaName || 'Phòng trọ',
  };
}

function getZaloError(code: number, raw?: string): string {
  const errors: Record<number, string> = {
    [-201]: 'Vượt quá giới hạn gửi hàng ngày',
    [-202]: 'Template không tồn tại hoặc chưa duyệt',
    [-203]: 'Dữ liệu template không hợp lệ (thiếu biến)',
    [-204]: 'Số điện thoại không có tài khoản Zalo',
    [-205]: 'Template đã bị tạm dừng',
    [-206]: 'Không đủ số dư tài khoản ZNS',
    [-207]: 'Vượt quá giới hạn gửi cho 1 SĐT trong ngày',
    [-210]: 'OA chưa được xác thực',
    [-211]: 'Template chưa được phê duyệt',
    [-300]: 'Access Token không hợp lệ hoặc hết hạn',
    [-301]: 'Không có quyền gửi ZNS',
    [-500]: 'Lỗi hệ thống Zalo',
  };
  return errors[code] || raw || `Lỗi Zalo (code: ${code})`;
}

// ─────────────────────────────────────────────────────────
// Core: Gửi ZNS
// ─────────────────────────────────────────────────────────
export async function sendZNS(
  phone: string,
  templateId: string,
  templateData: Record<string, string>,
  config?: Partial<ZaloConfig>
): Promise<ZaloResult> {
  const cfg = resolveConfig(config);
  if (!cfg) {
    return { success: false, message: 'Chưa cấu hình Zalo Access Token', phone };
  }
  if (!templateId) {
    return { success: false, message: 'Chưa cấu hình Template ID', phone };
  }

  const normalizedPhone = normalizePhone(phone);

  try {
    const payload = {
      phone: normalizedPhone,
      template_id: templateId,
      template_data: templateData,
      tracking_id: `phong-tro-${Date.now()}`,
    };

    const res = await fetch('https://business.openapi.zalo.me/message/template', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'access_token': cfg.accessToken,
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as ZaloApiResponse;

    if (data.error === 0) {
      return { success: true, message: 'Gửi ZNS thành công', zaloMessageId: data.data?.msg_id, phone: normalizedPhone };
    } else {
      return { success: false, message: getZaloError(data.error, data.message), phone: normalizedPhone };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi kết nối';
    return { success: false, message: msg, phone: normalizedPhone };
  }
}

export async function sendOAMessage(
  userId: string,
  text: string,
  config?: Partial<ZaloConfig>
): Promise<ZaloResult> {
  const cfg = resolveConfig(config);
  if (!cfg) {
    return { success: false, message: 'ChÆ°a cáº¥u hĂ¬nh Zalo Access Token' };
  }

  try {
    const res = await fetch('https://openapi.zalo.me/v3.0/oa/message/cs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        access_token: cfg.accessToken,
      },
      body: JSON.stringify({
        recipient: { user_id: userId },
        message: { text },
      }),
    });

    const data = (await res.json()) as ZaloApiResponse;

    if (data.error === 0) {
      return {
        success: true,
        message: 'Gá»­i tin nháº¯n OA thĂ nh cĂ´ng',
        zaloMessageId: data.data?.msg_id || data.data?.message_id,
      };
    }

    return {
      success: false,
      message: getZaloError(data.error ?? -500, data.message),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lá»—i káº¿t ná»‘i';
    return { success: false, message: msg };
  }
}

// ─────────────────────────────────────────────────────────
// Gửi nhiều (batch)
// ─────────────────────────────────────────────────────────
export async function sendZNSBatch(
  recipients: Array<{ phone: string; templateData: Record<string, string> }>,
  templateId: string,
  config?: Partial<ZaloConfig>
): Promise<ZaloBatchResult> {
  const results = await Promise.all(
    recipients.map(({ phone, templateData }) => sendZNS(phone, templateId, templateData, config))
  );
  const success = results.filter(r => r.success).length;
  return { total: recipients.length, success, failed: recipients.length - success, results };
}

// ─────────────────────────────────────────────────────────
// Templates
// ─────────────────────────────────────────────────────────
export const ZALO_ZNS_TEMPLATES = {
  hoaDonQuaHan: (
    tenKhach: string, maHoaDon: string, maPhong: string,
    soTien: number, hanThanhToan: Date
  ) => ({
    templateId: process.env.ZALO_ZNS_TEMPLATE_ID_HOA_DON || '',
    templateData: {
      ten_khach: tenKhach,
      ma_hoa_don: maHoaDon,
      ma_phong: maPhong,
      so_tien: soTien.toLocaleString('vi-VN') + 'đ',
      han_thanh_toan: hanThanhToan.toLocaleDateString('vi-VN'),
    },
  }),

  hopDongSapHetHan: (
    tenKhach: string, maHopDong: string, maPhong: string,
    ngayHetHan: Date, soNgay: number
  ) => ({
    templateId: process.env.ZALO_ZNS_TEMPLATE_ID_HOP_DONG || '',
    templateData: {
      ten_khach: tenKhach,
      ma_hop_dong: maHopDong,
      ma_phong: maPhong,
      ngay_het_han: ngayHetHan.toLocaleDateString('vi-VN'),
      so_ngay_con_lai: soNgay.toString(),
    },
  }),

  thongBaoChung: (tenKhach: string, noiDung: string) => ({
    templateId: process.env.ZALO_ZNS_TEMPLATE_ID_THONG_BAO || process.env.ZALO_ZNS_TEMPLATE_ID || '',
    templateData: {
      ten_khach: tenKhach,
      noi_dung: noiDung,
    },
  }),
};
