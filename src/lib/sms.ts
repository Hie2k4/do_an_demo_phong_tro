/**
 * SMS Service - tích hợp ESMS.vn (Việt Nam)
 * Đăng ký tại: https://esms.vn
 * Docs API: https://esms.vn/tai-lieu-api
 */

export interface SMSResult {
  success: boolean;
  message: string;
  code?: string;
  phone?: string;
}

export interface SMSBatchResult {
  total: number;
  success: number;
  failed: number;
  results: SMSResult[];
}

// Chuẩn hoá số điện thoại VN về dạng 84xxxxxxxxx
function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('84')) return digits;
  if (digits.startsWith('0')) return '84' + digits.slice(1);
  return '84' + digits;
}

// Kiểm tra cấu hình ESMS
function checkConfig(): { ok: boolean; error?: string } {
  if (!process.env.ESMS_API_KEY) {
    return { ok: false, error: 'Thiếu ESMS_API_KEY trong .env.local' };
  }
  if (!process.env.ESMS_SECRET_KEY) {
    return { ok: false, error: 'Thiếu ESMS_SECRET_KEY trong .env.local' };
  }
  if (!process.env.ESMS_BRAND_NAME) {
    return { ok: false, error: 'Thiếu ESMS_BRAND_NAME trong .env.local' };
  }
  return { ok: true };
}

/**
 * Gửi SMS cho 1 số điện thoại
 */
export async function sendSMS(phone: string, message: string): Promise<SMSResult> {
  const config = checkConfig();
  if (!config.ok) {
    console.error('[SMS]', config.error);
    return { success: false, message: config.error!, phone };
  }

  const normalizedPhone = normalizePhone(phone);

  try {
    const payload = {
      ApiKey: process.env.ESMS_API_KEY,
      SecretKey: process.env.ESMS_SECRET_KEY,
      Phone: normalizedPhone,
      Content: message,
      SmsType: process.env.ESMS_SMS_TYPE || '2', // 2 = Brandname (quảng cáo/thông báo), 8 = OTP
      Brandname: process.env.ESMS_BRAND_NAME,
      IsUnicode: '1', // hỗ trợ tiếng Việt có dấu
    };

    const response = await fetch('https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_get_json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const data = await response.json();

    // ESMS trả về CodeResult: "100" = thành công
    if (data.CodeResult === '100') {
      console.log(`[SMS] Gửi thành công tới ${phone}`);
      return {
        success: true,
        message: 'Gửi SMS thành công',
        code: data.CodeResult,
        phone: normalizedPhone,
      };
    } else {
      const errorMsg = getESMSErrorMessage(data.CodeResult);
      console.error(`[SMS] Gửi thất bại tới ${phone}: ${errorMsg} (code: ${data.CodeResult})`);
      return {
        success: false,
        message: errorMsg,
        code: data.CodeResult,
        phone: normalizedPhone,
      };
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Lỗi không xác định';
    console.error(`[SMS] Lỗi khi gửi tới ${phone}:`, msg);
    return { success: false, message: msg, phone: normalizedPhone };
  }
}

/**
 * Gửi SMS cho nhiều số điện thoại
 */
export async function sendSMSBatch(
  phones: string[],
  message: string
): Promise<SMSBatchResult> {
  const results = await Promise.all(
    phones.map(phone => sendSMS(phone, message))
  );

  const success = results.filter(r => r.success).length;
  return {
    total: phones.length,
    success,
    failed: phones.length - success,
    results,
  };
}

/**
 * Các template SMS chuẩn
 */
export const SMS_TEMPLATES = {
  // Thông báo hóa đơn mới
  hoaDonMoi: (tenKhach: string, thang: number, nam: number, soTien: number, maPhong: string) =>
    `${process.env.ESMS_BRAND_NAME || 'PhongTro'}: Xin chao ${tenKhach}, hoa don thang ${thang}/${nam} phong ${maPhong} la ${soTien.toLocaleString('vi-VN')}d. Vui long thanh toan dung han.`,

  // Nhắc nhở hóa đơn quá hạn
  hoaDonQuaHan: (tenKhach: string, maHoaDon: string, soTienConLai: number, maPhong: string) =>
    `${process.env.ESMS_BRAND_NAME || 'PhongTro'}: ${tenKhach} oi, hoa don ${maHoaDon} phong ${maPhong} da qua han. Con lai: ${soTienConLai.toLocaleString('vi-VN')}d. Vui long thanh toan som.`,

  // Nhắc nhở hợp đồng sắp hết hạn
  hopDongSapHetHan: (tenKhach: string, maHopDong: string, ngayHetHan: string, soNgay: number) =>
    `${process.env.ESMS_BRAND_NAME || 'PhongTro'}: ${tenKhach} oi, hop dong ${maHopDong} se het han ngay ${ngayHetHan} (con ${soNgay} ngay). Lien he quan ly de gia han.`,

  // Thông báo chung tùy chỉnh
  thongBaoChung: (tenKhach: string, noiDung: string) =>
    `${process.env.ESMS_BRAND_NAME || 'PhongTro'}: Xin chao ${tenKhach}. ${noiDung}`,
};

// Bảng mã lỗi ESMS
function getESMSErrorMessage(code: string): string {
  const errors: Record<string, string> = {
    '99': 'Lỗi hệ thống ESMS',
    '101': 'ApiKey không hợp lệ',
    '102': 'SecretKey không hợp lệ',
    '103': 'Không đủ tin nhắn trong tài khoản',
    '104': 'Số điện thoại không hợp lệ',
    '105': 'Nội dung tin nhắn quá dài',
    '106': 'Brandname chưa được kích hoạt',
    '108': 'Loại SMS không hợp lệ',
    '109': 'Spam - gửi quá nhiều SMS cùng lúc',
    '110': 'Số điện thoại không tồn tại',
    '111': 'Số điện thoại bị chặn',
    '118': 'Loại tin nhắn không hợp lệ',
    '119': 'Brandname không được dùng loại tin này',
    '131': 'Tài khoản bị khóa',
    '132': 'Nội dung có từ ngữ bị cấm',
  };
  return errors[code] || `Lỗi không xác định (code: ${code})`;
}
