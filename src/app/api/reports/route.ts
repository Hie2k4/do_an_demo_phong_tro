import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import HoaDon from '@/models/HoaDon';
import ThanhToan from '@/models/ThanhToan';
import Phong from '@/models/Phong';
import HopDong from '@/models/HopDong';
import KhachThue from '@/models/KhachThue';
import NguoiDung from '@/models/NguoiDung';
import ToaNha from '@/models/ToaNha';
// Force model registration
void [HoaDon, ThanhToan, Phong, HopDong, KhachThue, NguoiDung, ToaNha];

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session) {
      return NextResponse.json(
        { message: 'Unauthorized' },
        { status: 401 }
      );
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'revenue';
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const format = searchParams.get('format') || 'json';

    let start, end;
    
    if (startDate && endDate) {
      start = new Date(startDate);
      end = new Date(endDate);
    } else {
      // Default to current month
      const now = new Date();
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    }

    switch (type) {
      case 'revenue':
        return await getRevenueReport(start, end, format);
      case 'rooms':
        return await getRoomReport(format);
      case 'contracts':
        return await getContractReport(start, end, format);
      case 'payments':
        return await getPaymentReport(start, end, format);
      default:
        return NextResponse.json(
          { message: 'Loại báo cáo không hợp lệ' },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error('Error generating report:', error);
    return NextResponse.json(
      { message: 'Lỗi khi tạo báo cáo' },
      { status: 500 }
    );
  }
}

async function getRevenueReport(start: Date, end: Date, format: string) {
  // Get revenue by month
  const revenueByMonth = await ThanhToan.aggregate([
    {
      $match: {
        ngayThanhToan: {
          $gte: start,
          $lte: end,
        },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$ngayThanhToan' },
          month: { $month: '$ngayThanhToan' },
        },
        total: { $sum: '$soTien' },
        count: { $sum: 1 },
      },
    },
    {
      $sort: { '_id.year': 1, '_id.month': 1 },
    },
  ]);

  // Get revenue by payment method
  const revenueByMethod = await ThanhToan.aggregate([
    {
      $match: {
        ngayThanhToan: {
          $gte: start,
          $lte: end,
        },
      },
    },
    {
      $group: {
        _id: '$phuongThuc',
        total: { $sum: '$soTien' },
        count: { $sum: 1 },
      },
    },
  ]);

  // Get total revenue
  const totalRevenue = await ThanhToan.aggregate([
    {
      $match: {
        ngayThanhToan: {
          $gte: start,
          $lte: end,
        },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$soTien' },
        count: { $sum: 1 },
      },
    },
  ]);

  const data = {
    period: {
      start: start.toISOString().split('T')[0],
      end: end.toISOString().split('T')[0],
    },
    totalRevenue: totalRevenue[0]?.total || 0,
    totalPayments: totalRevenue[0]?.count || 0,
    revenueByMonth,
    revenueByMethod,
  };

  if (format === 'csv') {
    const csvContent = generateRevenueCSV(data);
    const encoder = new TextEncoder();
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const csvBytes = encoder.encode(csvContent);
    const combined = new Uint8Array(bom.length + csvBytes.length);
    combined.set(bom, 0);
    combined.set(csvBytes, bom.length);
    return new Response(combined, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bao-cao-doanh-thu.csv"',
      },
    });
  }

  return NextResponse.json({
    success: true,
    data,
  });
}

async function getRoomReport(format: string) {
  const roomStats = await Phong.aggregate([
    {
      $group: {
        _id: '$trangThai',
        count: { $sum: 1 },
      },
    },
  ]);

  const totalRooms = await Phong.countDocuments();
  const occupiedRooms = await Phong.countDocuments({ trangThai: 'dangThue' });
  const emptyRooms = await Phong.countDocuments({ trangThai: 'trong' });
  const maintenanceRooms = await Phong.countDocuments({ trangThai: 'baoTri' });

  const occupancyRate = totalRooms > 0 ? (occupiedRooms / totalRooms) * 100 : 0;

  const data = {
    totalRooms,
    occupiedRooms,
    emptyRooms,
    maintenanceRooms,
    occupancyRate: Math.round(occupancyRate * 100) / 100,
    roomStats,
  };

  if (format === 'csv') {
    const csvContent = generateRoomCSV(data);
    const encoder = new TextEncoder();
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const csvBytes = encoder.encode(csvContent);
    const combined = new Uint8Array(bom.length + csvBytes.length);
    combined.set(bom, 0);
    combined.set(csvBytes, bom.length);
    return new Response(combined, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bao-cao-phong.csv"',
      },
    });
  }

  return NextResponse.json({
    success: true,
    data,
  });
}

async function getContractReport(start: Date, end: Date, format: string) {
  const contracts = await HopDong.find({
    ngayTao: {
      $gte: start,
      $lte: end,
    },
  })
    .populate('phong', 'maPhong toaNha')
    .populate('nguoiDaiDien', 'hoTen soDienThoai')
    .sort({ ngayTao: -1 });

  const contractStats = await HopDong.aggregate([
    {
      $match: {
        ngayTao: {
          $gte: start,
          $lte: end,
        },
      },
    },
    {
      $group: {
        _id: '$trangThai',
        count: { $sum: 1 },
        totalValue: { $sum: '$giaThue' },
      },
    },
  ]);

  const data = {
    period: {
      start: start.toISOString().split('T')[0],
      end: end.toISOString().split('T')[0],
    },
    totalContracts: contracts.length,
    contracts,
    contractStats,
  };

  if (format === 'csv') {
    const csvContent = generateContractCSV(data);
    const encoder = new TextEncoder();
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const csvBytes = encoder.encode(csvContent);
    const combined = new Uint8Array(bom.length + csvBytes.length);
    combined.set(bom, 0);
    combined.set(csvBytes, bom.length);
    return new Response(combined, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bao-cao-hop-dong.csv"',
      },
    });
  }

  return NextResponse.json({
    success: true,
    data,
  });
}

async function getPaymentReport(start: Date, end: Date, format: string) {
  const payments = await ThanhToan.find({
    ngayThanhToan: {
      $gte: start,
      $lte: end,
    },
  })
    .populate('hoaDon', 'maHoaDon tongTien')
    .populate('nguoiNhan', 'ten email')
    .sort({ ngayThanhToan: -1 });

  const paymentStats = await ThanhToan.aggregate([
    {
      $match: {
        ngayThanhToan: {
          $gte: start,
          $lte: end,
        },
      },
    },
    {
      $group: {
        _id: '$phuongThuc',
        total: { $sum: '$soTien' },
        count: { $sum: 1 },
      },
    },
  ]);

  const data = {
    period: {
      start: start.toISOString().split('T')[0],
      end: end.toISOString().split('T')[0],
    },
    totalPayments: payments.length,
    totalAmount: payments.reduce((sum, p) => sum + p.soTien, 0),
    payments,
    paymentStats,
  };

  if (format === 'csv') {
    const csvContent = generatePaymentCSV(data);
    const encoder = new TextEncoder();
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const csvBytes = encoder.encode(csvContent);
    const combined = new Uint8Array(bom.length + csvBytes.length);
    combined.set(bom, 0);
    combined.set(csvBytes, bom.length);
    return new Response(combined, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bao-cao-thanh-toan.csv"',
      },
    });
  }

  return NextResponse.json({
    success: true,
    data,
  });
}

function generateRevenueCSV(data: any): string {
  const sep = ';';
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const n = (v: number) => v;  // numbers raw, no quotes
  let csv = '';
  csv += q('Báo cáo doanh thu') + '\n';
  csv += q('Từ ngày') + sep + q(data.period.start) + '\n';
  csv += q('Đến ngày') + sep + q(data.period.end) + '\n';
  csv += q('Tổng doanh thu') + sep + data.totalRevenue + '\n';
  csv += q('Tổng giao dịch') + sep + data.totalPayments + '\n';
  csv += '\n';

  csv += q('Doanh thu theo tháng') + '\n';
  csv += [q('Tháng'), q('Năm'), q('Tổng tiền (VNĐ)'), q('Số giao dịch')].join(sep) + '\n';
  data.revenueByMonth.forEach((item: any) => {
    csv += [q(item._id.month), q(item._id.year), item.total, item.count].join(sep) + '\n';
  });
  csv += '\n';

  csv += q('Doanh thu theo phương thức') + '\n';
  csv += [q('Phương thức'), q('Tổng tiền (VNĐ)'), q('Số giao dịch')].join(sep) + '\n';
  data.revenueByMethod.forEach((item: any) => {
    const method = item._id === 'tienMat' ? 'Tiền mặt' :
                   item._id === 'chuyenKhoan' ? 'Chuyển khoản' : 'Ví điện tử';
    csv += [q(method), item.total, item.count].join(sep) + '\n';
  });
  return csv;
}

function generateRoomCSV(data: any): string {
  const sep = ';';
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  let csv = '';
  csv += q('Báo cáo tình trạng phòng') + '\n';
  csv += q('Tổng số phòng') + sep + data.totalRooms + '\n';
  csv += q('Phòng đang thuê') + sep + data.occupiedRooms + '\n';
  csv += q('Phòng trống') + sep + data.emptyRooms + '\n';
  csv += q('Phòng bảo trì') + sep + data.maintenanceRooms + '\n';
  csv += q('Tỷ lệ lấp đầy') + sep + q(data.occupancyRate + '%') + '\n';
  csv += '\n';
  csv += q('Thống kê theo trạng thái') + '\n';
  csv += [q('Trạng thái'), q('Số phòng')].join(sep) + '\n';
  data.roomStats.forEach((item: any) => {
    const status = item._id === 'trong' ? 'Trống' : item._id === 'dangThue' ? 'Đang thuê' :
                   item._id === 'baoTri' ? 'Bảo trì' : 'Đã đặt';
    csv += [q(status), item.count].join(sep) + '\n';
  });
  return csv;
}

function generateContractCSV(data: any): string {
  const sep = ';';
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  let csv = '';
  csv += q('Báo cáo hợp đồng') + '\n';
  csv += q('Từ ngày') + sep + q(data.period.start) + '\n';
  csv += q('Đến ngày') + sep + q(data.period.end) + '\n';
  csv += q('Tổng hợp đồng') + sep + data.totalContracts + '\n';
  csv += '\n';
  csv += [q('Mã hợp đồng'), q('Phòng'), q('Khách thuê'), q('Ngày bắt đầu'), q('Ngày kết thúc'), q('Giá thuê (VNĐ)'), q('Trạng thái')].join(sep) + '\n';
  data.contracts.forEach((contract: any) => {
    const status = contract.trangThai === 'hoatDong' ? 'Hoạt động' :
                   contract.trangThai === 'hetHan' ? 'Hết hạn' : 'Đã hủy';
    csv += [
      q(contract.maHopDong),
      q(contract.phong?.maPhong || ''),
      q(contract.nguoiDaiDien?.hoTen || ''),
      q(new Date(contract.ngayBatDau).toLocaleDateString('vi-VN')),
      q(new Date(contract.ngayKetThuc).toLocaleDateString('vi-VN')),
      contract.giaThue,
      q(status),
    ].join(sep) + '\n';
  });
  return csv;
}

function generatePaymentCSV(data: any): string {
  const sep = ';';
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  let csv = '';
  csv += q('Báo cáo thanh toán') + '\n';
  csv += q('Từ ngày') + sep + q(data.period.start) + '\n';
  csv += q('Đến ngày') + sep + q(data.period.end) + '\n';
  csv += q('Tổng giao dịch') + sep + data.totalPayments + '\n';
  csv += q('Tổng tiền (VNĐ)') + sep + data.totalAmount + '\n';
  csv += '\n';
  csv += [q('Ngày thanh toán'), q('Mã hóa đơn'), q('Số tiền (VNĐ)'), q('Phương thức'), q('Ghi chú')].join(sep) + '\n';
  data.payments.forEach((payment: any) => {
    const method = payment.phuongThuc === 'tienMat' ? 'Tiền mặt' :
                   payment.phuongThuc === 'chuyenKhoan' ? 'Chuyển khoản' : 'Ví điện tử';
    csv += [
      q(new Date(payment.ngayThanhToan).toLocaleDateString('vi-VN')),
      q(payment.hoaDon?.maHoaDon || ''),
      payment.soTien,
      q(method),
      q(payment.ghiChu || ''),
    ].join(sep) + '\n';
  });
  return csv;
}
