'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  TrendingUp, DoorOpen, FileText, CreditCard,
  Download, RefreshCw, BarChart3, PieChart, Calendar,
  ArrowUpRight, ArrowDownRight, Minus,
} from 'lucide-react';
import { toast } from 'sonner';

const fmt = (n: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n || 0);
const fmtCompact = (n: number) => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0) + 'đ';

const METHOD_LABELS: Record<string, string> = {
  tienMat: 'Tiền mặt',
  chuyenKhoan: 'Chuyển khoản',
  viDienTu: 'Ví điện tử',
};

const STATUS_COLORS: Record<string, string> = {
  trong: 'bg-green-500',
  dangThue: 'bg-blue-500',
  baoTri: 'bg-yellow-500',
  daDat: 'bg-purple-500',
};
const STATUS_LABELS: Record<string, string> = {
  trong: 'Trống',
  dangThue: 'Đang thuê',
  baoTri: 'Bảo trì',
  daDat: 'Đã đặt',
};

export default function BaoCaoPage() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(false);
  const [reportType, setReportType] = useState<'revenue' | 'rooms' | 'contracts' | 'payments'>('revenue');
  const [data, setData] = useState<any>(null);

  // Date range - default current month
  const now = new Date();
  const [startDate, setStartDate] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  );
  const [endDate, setEndDate] = useState(
    new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0]
  );

  useEffect(() => { document.title = 'Báo cáo'; }, []);
  useEffect(() => { fetchReport(); }, [reportType, startDate, endDate]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        type: reportType,
        startDate,
        endDate,
      });
      const res = await fetch(`/api/reports?${params}`);
      if (res.ok) {
        const result = await res.json();
        if (result.success) setData(result.data);
      } else {
        toast.error('Không thể tải báo cáo');
      }
    } catch {
      toast.error('Lỗi kết nối');
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate]);

  const handleExportCSV = async () => {
    try {
      const params = new URLSearchParams({ type: reportType, startDate, endDate, format: 'csv' });
      const res = await fetch(`/api/reports?${params}`);
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `bao-cao-${reportType}-${startDate}-${endDate}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Đã xuất báo cáo CSV!');
      }
    } catch {
      toast.error('Lỗi xuất CSV');
    }
  };

  const setQuickRange = (range: 'thisMonth' | 'lastMonth' | 'thisYear' | 'last3Months') => {
    const n = new Date();
    switch (range) {
      case 'thisMonth':
        setStartDate(`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-01`);
        setEndDate(new Date(n.getFullYear(), n.getMonth() + 1, 0).toISOString().split('T')[0]);
        break;
      case 'lastMonth': {
        const lm = new Date(n.getFullYear(), n.getMonth() - 1, 1);
        setStartDate(lm.toISOString().split('T')[0]);
        setEndDate(new Date(lm.getFullYear(), lm.getMonth() + 1, 0).toISOString().split('T')[0]);
        break;
      }
      case 'last3Months': {
        const s = new Date(n.getFullYear(), n.getMonth() - 2, 1);
        setStartDate(s.toISOString().split('T')[0]);
        setEndDate(new Date(n.getFullYear(), n.getMonth() + 1, 0).toISOString().split('T')[0]);
        break;
      }
      case 'thisYear':
        setStartDate(`${n.getFullYear()}-01-01`);
        setEndDate(`${n.getFullYear()}-12-31`);
        break;
    }
  };

  const canViewReports = session?.user?.role !== 'nhanVien';

  if (!canViewReports) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <BarChart3 className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Bạn không có quyền xem báo cáo</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Báo cáo & Thống kê</h1>
          <p className="text-xs md:text-sm text-gray-500">Phân tích dữ liệu hệ thống theo thời gian</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchReport} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={loading || reportType === 'rooms'}>
            <Download className="h-4 w-4 mr-1" />
            Xuất CSV
          </Button>
        </div>
      </div>

      {/* Report type tabs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {[
          { key: 'revenue', label: 'Doanh thu', icon: <TrendingUp className="h-4 w-4" /> },
          { key: 'rooms', label: 'Phòng', icon: <DoorOpen className="h-4 w-4" /> },
          { key: 'contracts', label: 'Hợp đồng', icon: <FileText className="h-4 w-4" /> },
          { key: 'payments', label: 'Thanh toán', icon: <CreditCard className="h-4 w-4" /> },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setReportType(tab.key as any)}
            className={`flex items-center justify-center gap-2 p-3 rounded-lg border-2 text-sm font-medium transition-all ${
              reportType === tab.key
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {/* Filters - only show date range for non-rooms reports */}
      {reportType !== 'rooms' && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex gap-2 flex-wrap">
                {[
                  { key: 'thisMonth', label: 'Tháng này' },
                  { key: 'lastMonth', label: 'Tháng trước' },
                  { key: 'last3Months', label: '3 tháng' },
                  { key: 'thisYear', label: 'Năm nay' },
                ].map(r => (
                  <button
                    key={r.key}
                    onClick={() => setQuickRange(r.key as any)}
                    className="px-3 py-1.5 text-xs rounded-full border border-gray-200 hover:border-blue-400 hover:text-blue-600 transition-colors"
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div className="flex items-end gap-2 ml-auto">
                <div>
                  <Label className="text-xs">Từ ngày</Label>
                  <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="text-sm h-8 w-36" />
                </div>
                <div>
                  <Label className="text-xs">Đến ngày</Label>
                  <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="text-sm h-8 w-36" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      )}

      {/* ── REVENUE REPORT ── */}
      {!loading && data && reportType === 'revenue' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Tổng doanh thu</p>
                <p className="text-2xl md:text-3xl font-bold text-green-600 mt-1">{fmtCompact(data.totalRevenue)}</p>
                <p className="text-xs text-gray-400 mt-1">{fmt(data.totalRevenue)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Số giao dịch</p>
                <p className="text-2xl md:text-3xl font-bold text-blue-600 mt-1">{data.totalPayments}</p>
                <p className="text-xs text-gray-400 mt-1">lượt thanh toán</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">TB mỗi giao dịch</p>
                <p className="text-2xl md:text-3xl font-bold text-purple-600 mt-1">
                  {fmtCompact(data.totalPayments > 0 ? data.totalRevenue / data.totalPayments : 0)}
                </p>
                <p className="text-xs text-gray-400 mt-1">trung bình</p>
              </CardContent>
            </Card>
          </div>

          {/* Revenue by month */}
          {data.revenueByMonth?.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />Doanh thu theo tháng
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {data.revenueByMonth.map((item: any, i: number) => {
                    const maxVal = Math.max(...data.revenueByMonth.map((x: any) => x.total));
                    const pct = maxVal > 0 ? (item.total / maxVal) * 100 : 0;
                    return (
                      <div key={i} className="flex items-center gap-3 text-sm">
                        <span className="w-20 text-gray-500 text-xs shrink-0">T{item._id.month}/{item._id.year}</span>
                        <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full flex items-center justify-end pr-2 transition-all"
                            style={{ width: `${Math.max(pct, 2)}%` }}
                          >
                            {pct > 20 && <span className="text-white text-[10px] font-medium">{fmtCompact(item.total)}</span>}
                          </div>
                        </div>
                        <span className="text-xs text-gray-600 w-24 text-right shrink-0">{fmtCompact(item.total)}</span>
                        <Badge variant="outline" className="text-xs w-12 justify-center">{item.count}</Badge>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* By method */}
          {data.revenueByMethod?.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <PieChart className="h-4 w-4" />Theo phương thức thanh toán
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {data.revenueByMethod.map((item: any) => (
                    <div key={item._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border">
                      <div>
                        <p className="font-medium text-sm">{METHOD_LABELS[item._id] || item._id}</p>
                        <p className="text-xs text-gray-500">{item.count} giao dịch</p>
                      </div>
                      <p className="font-bold text-green-600 text-sm">{fmtCompact(item.total)}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {data.totalRevenue === 0 && (
            <div className="text-center py-8 text-gray-400">
              <TrendingUp className="h-10 w-10 mx-auto mb-2" />
              <p>Không có dữ liệu doanh thu trong khoảng thời gian này</p>
            </div>
          )}
        </div>
      )}

      {/* ── ROOM REPORT ── */}
      {!loading && data && reportType === 'rooms' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Tổng phòng', value: data.totalRooms, color: 'text-gray-900', bg: 'bg-gray-100' },
              { label: 'Đang thuê', value: data.occupiedRooms, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'Phòng trống', value: data.emptyRooms, color: 'text-green-600', bg: 'bg-green-50' },
              { label: 'Bảo trì', value: data.maintenanceRooms, color: 'text-yellow-600', bg: 'bg-yellow-50' },
            ].map(stat => (
              <Card key={stat.label} className={stat.bg}>
                <CardContent className="pt-4">
                  <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
                  <p className={`text-3xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Tỷ lệ lấp đầy</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Tỷ lệ phòng đang thuê</span>
                  <span className="font-bold text-blue-600">{data.occupancyRate}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-4 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all"
                    style={{ width: `${data.occupancyRate}%` }}
                  />
                </div>
                {data.roomStats?.map((stat: any) => (
                  <div key={stat._id} className="flex items-center justify-between text-sm p-2 rounded bg-gray-50">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${STATUS_COLORS[stat._id] || 'bg-gray-400'}`} />
                      <span>{STATUS_LABELS[stat._id] || stat._id}</span>
                    </div>
                    <span className="font-medium">{stat.count} phòng</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── CONTRACT REPORT ── */}
      {!loading && data && reportType === 'contracts' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-xs text-gray-500">Tổng hợp đồng</p>
                  <p className="text-2xl font-bold text-gray-900">{data.totalContracts}</p>
                </div>
                {data.contractStats?.map((stat: any) => (
                  <div key={stat._id}>
                    <p className="text-xs text-gray-500">
                      {stat._id === 'hoatDong' ? 'Đang hoạt động' : stat._id === 'hetHan' ? 'Hết hạn' : 'Đã hủy'}
                    </p>
                    <p className="text-2xl font-bold text-blue-600">{stat.count}</p>
                    <p className="text-xs text-gray-400">{fmtCompact(stat.totalValue || 0)}/tháng</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {data.contracts?.length > 0 ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Chi tiết hợp đồng</CardTitle>
                <CardDescription className="text-xs">{data.contracts.length} hợp đồng trong kỳ</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {data.contracts.map((contract: any) => (
                    <div key={contract._id} className="flex items-center justify-between p-3 border rounded-lg text-sm hover:bg-gray-50">
                      <div>
                        <p className="font-medium">{contract.maHopDong}</p>
                        <p className="text-xs text-gray-500">
                          {contract.phong?.maPhong} — {contract.nguoiDaiDien?.hoTen}
                        </p>
                        <p className="text-xs text-gray-400">
                          {new Date(contract.ngayBatDau).toLocaleDateString('vi-VN')} → {new Date(contract.ngayKetThuc).toLocaleDateString('vi-VN')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-green-600">{fmtCompact(contract.giaThue)}/tháng</p>
                        <Badge variant={contract.trangThai === 'hoatDong' ? 'default' : 'secondary'} className="text-xs mt-1">
                          {contract.trangThai === 'hoatDong' ? 'Đang hoạt động' : 'Hết hạn'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="text-center py-8 text-gray-400">
              <FileText className="h-10 w-10 mx-auto mb-2" />
              <p>Không có hợp đồng nào trong kỳ này</p>
            </div>
          )}
        </div>
      )}

      {/* ── PAYMENT REPORT ── */}
      {!loading && data && reportType === 'payments' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-gray-500 font-medium uppercase">Số giao dịch</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{data.totalPayments}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-gray-500 font-medium uppercase">Tổng tiền</p>
                <p className="text-2xl font-bold text-green-600 mt-1">{fmtCompact(data.totalAmount)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-gray-500 font-medium uppercase">Theo phương thức</p>
                <div className="flex gap-1 mt-2 flex-wrap">
                  {data.paymentStats?.map((stat: any) => (
                    <Badge key={stat._id} variant="outline" className="text-xs">
                      {METHOD_LABELS[stat._id] || stat._id}: {stat.count}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {data.payments?.length > 0 ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Chi tiết giao dịch</CardTitle>
                <CardDescription className="text-xs">{data.payments.length} giao dịch</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {data.payments.map((tt: any) => (
                    <div key={tt._id} className="flex items-center justify-between p-3 border rounded-lg text-sm hover:bg-gray-50">
                      <div>
                        <p className="font-medium">{tt.hoaDon?.maHoaDon || 'N/A'}</p>
                        <p className="text-xs text-gray-500">{new Date(tt.ngayThanhToan).toLocaleDateString('vi-VN')} — {METHOD_LABELS[tt.phuongThuc] || tt.phuongThuc}</p>
                        {tt.thongTinChuyenKhoan?.soGiaoDich && (
                          <p className="text-xs text-gray-400 font-mono">{tt.thongTinChuyenKhoan.soGiaoDich}</p>
                        )}
                      </div>
                      <p className="font-bold text-green-600">{fmt(tt.soTien)}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="text-center py-8 text-gray-400">
              <CreditCard className="h-10 w-10 mx-auto mb-2" />
              <p>Không có giao dịch nào trong kỳ này</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
