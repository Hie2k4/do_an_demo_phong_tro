import HopDong from '@/models/HopDong';
import Phong from '@/models/Phong';
import KhachThue from '@/models/KhachThue';

/**
 * Tính trạng thái phòng dựa trên hợp đồng.
 *
 * Quy tắc:
 * - baoTri : admin set thủ công → GIỮ NGUYÊN, không tự ghi đè
 * - daDat  : admin set thủ công → GIỮ NGUYÊN trừ khi có hợp đồng đang chạy
 * - dangThue: có hợp đồng đang hoạt động (ngayBatDau ≤ hôm nay ≤ ngayKetThuc)
 * - trong  : không có hợp đồng nào
 */
export async function calculatePhongStatus(
  phongId: string
): Promise<'trong' | 'daDat' | 'dangThue' | 'baoTri'> {
  try {
    const phong = await Phong.findById(phongId).select('trangThai');
    const currentStatus = phong?.trangThai;

    // baoTri: luôn giữ nguyên
    if (currentStatus === 'baoTri') return 'baoTri';

    // Có hợp đồng đang chạy → dangThue (ưu tiên cao nhất)
    const hopDongHoatDong = await HopDong.findOne({
      phong: phongId,
      trangThai: 'hoatDong',
      ngayBatDau: { $lte: new Date() },
      ngayKetThuc: { $gte: new Date() },
    });
    if (hopDongHoatDong) return 'dangThue';

    // daDat: giữ nguyên nếu không có hợp đồng đang chạy
    // (admin đã mark thủ công hoặc có hợp đồng chưa bắt đầu)
    if (currentStatus === 'daDat') return 'daDat';

    // Có hợp đồng chưa bắt đầu → tự động daDat
    const hopDongDaDat = await HopDong.findOne({
      phong: phongId,
      trangThai: 'hoatDong',
      ngayBatDau: { $gt: new Date() },
    });
    if (hopDongDaDat) return 'daDat';

    // Không có gì → trống
    return 'trong';
  } catch (error) {
    console.error('Error calculating phong status:', error);
    return 'trong';
  }
}

export async function updatePhongStatus(phongId: string): Promise<void> {
  try {
    const newStatus = await calculatePhongStatus(phongId);
    await Phong.findByIdAndUpdate(phongId, { trangThai: newStatus });
  } catch (error) {
    console.error('Error updating phong status:', error);
  }
}

export async function calculateKhachThueStatus(
  khachThueId: string
): Promise<'dangThue' | 'daTraPhong' | 'chuaThue'> {
  try {
    const hopDongHoatDong = await HopDong.findOne({
      $or: [{ khachThueId }, { nguoiDaiDien: khachThueId }],
      trangThai: 'hoatDong',
      ngayBatDau: { $lte: new Date() },
      ngayKetThuc: { $gte: new Date() },
    });
    if (hopDongHoatDong) return 'dangThue';

    const hopDongDaCo = await HopDong.findOne({
      $or: [{ khachThueId }, { nguoiDaiDien: khachThueId }],
    });
    if (hopDongDaCo) return 'daTraPhong';

    return 'chuaThue';
  } catch (error) {
    console.error('Error calculating khach thue status:', error);
    return 'chuaThue';
  }
}

export async function updateKhachThueStatus(khachThueId: string): Promise<void> {
  try {
    const newStatus = await calculateKhachThueStatus(khachThueId);
    await KhachThue.findByIdAndUpdate(khachThueId, { trangThai: newStatus });
  } catch (error) {
    console.error('Error updating khach thue status:', error);
  }
}

export async function updateAllPhongStatus(phongId?: string): Promise<void> {
  try {
    if (phongId) {
      await updatePhongStatus(phongId);
    } else {
      const allPhong = await Phong.find({}, '_id');
      await Promise.all(allPhong.map(p => updatePhongStatus(p._id.toString())));
    }
  } catch (error) {
    console.error('Error updating all phong status:', error);
  }
}

export async function updateAllKhachThueStatus(khachThueIds?: string[]): Promise<void> {
  try {
    if (khachThueIds?.length) {
      await Promise.all(khachThueIds.map(id => updateKhachThueStatus(id)));
    } else {
      const allKhachThue = await KhachThue.find({}, '_id');
      await Promise.all(allKhachThue.map(k => updateKhachThueStatus(k._id.toString())));
    }
  } catch (error) {
    console.error('Error updating all khach thue status:', error);
  }
}
