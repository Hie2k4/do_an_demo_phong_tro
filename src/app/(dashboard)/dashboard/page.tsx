'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  Building2, DoorOpen, Users, Receipt, AlertTriangle,
  TrendingUp, Calendar, Clock, CheckCircle2, XCircle,
  CreditCard, FileText, RefreshCw, Wrench, ArrowUpRight,
} from 'lucide-react';
import Link from 'next/link';

interface Activity {
  id: string;
  type: 'thanhToan' | 'suCo' | 'hopDong' | 'hoaDonQuaHan';
  title: string;
  description: string;
  time: string;
  badge: 'success' | 'warning' | 'error' | 'info';
}

interface DashboardStats {
  tongSoPhong: number;
  phongTrong: number;
  phongDangThue: number;
  phongBaoTri: number;
  doanhThuThang: number;
  doanhThuNam: number;
  hoaDonSapDenHan: number;
  suCoCanXuLy: number;
  hopDongSapHetHan: number;
  recentActivities: Activity[];
}

const fmt = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', notation: 'compact', maximumFractionDigits: 1 }).format(n);

const fmtFull = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);

const fmtTime = (dateStr: string) => {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  if (hours < 24) return `${hours} giờ trước`;
  if (days < 7) return `${days} ngày trước`;
  return d.toLocaleDateString('vi-VN');
};

const badgeConfig = {
  success: { color: 'bg-green-500', label: 'Hoàn thành', icon: <CheckCircle2 className="h-3 w-3" /> },
  warning: { color: 'bg-yellow-500', label: 'Cần xử lý', icon: <AlertTriangle className="h-3 w-3" /> },
  error: { color: 'bg-red-500', label: 'Khẩn cấp', icon: <XCircle className="h-3 w-3" /> },
  info: { color: 'bg-blue-500', label: 'Mới', icon: <FileText className="h-3 w-3" /> },
};

const activityIcon = {
  thanhToan: <CreditCard className="h-4 w-4 text-green-600" />,
  suCo: <Wrench className="h-4 w-4 text-orange-500" />,
  hopDong: <FileText className="h-4 w-4 text-blue-600" />,
  hoaDonQuaHan: <Receipt className="h-4 w-4 text-red-500" />,
};

const activityLink = {
  thanhToan: '/dashboard/thanh-toan',
  suCo: '/dashboard/su-co',
  hopDong: '/dashboard/hop-dong',
  hoaDonQuaHan: '/dashboard/hoa-don',
};

export default function DashboardPage() {
  const { data: session } = useSession();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { document.title = 'Dashboard'; }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/stats');
      if (res.ok) {
        const result = await res.json();
        if (result.success) setStats(result.data);
      }
    } catch (e) {
      console.error('Error fetching stats:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchStats();
  };

  if (loading) {
    return (
      <div className="space-y-4 md:space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="pb-2"><div className="h-4 bg-gray-200 rounded w-3/4" /></CardHeader>
              <CardContent><div className="h-8 bg-gray-200 rounded w-1/2 mb-2" /><div className="h-3 bg-gray-200 rounded w-full" /></CardContent>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 bg-gray-200 rounded-lg animate-pulse" />
          <div className="h-64 bg-gray-200 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (!stats) return null;

  const occupancyRate = stats.tongSoPhong > 0
    ? Math.round((stats.phongDangThue / stats.tongSoPhong) * 100)
    : 0;

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">
            Xin chào, {session?.user?.name?.split(' ').slice(-1)[0]} 👋
          </h1>
          <p className="text-xs md:text-sm text-gray-500">
            {new Date().toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
        <Card className="relative overflow-hidden">
          <CardContent className="p-3 md:p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] md:text-xs font-medium text-gray-500 uppercase tracking-wide">Tổng phòng</p>
                <p className="text-2xl md:text-3xl font-bold text-gray-900 mt-1">{stats.tongSoPhong}</p>
                <p className="text-[10px] md:text-xs text-gray-500 mt-1">{stats.phongDangThue} đang thuê</p>
              </div>
              <div className="p-2 bg-blue-50 rounded-lg">
                <Building2 className="h-4 w-4 md:h-5 md:w-5 text-blue-600" />
              </div>
            </div>
            <div className="mt-3">
              <div className="flex justify-between text-[10px] mb-1">
                <span className="text-gray-500">Tỷ lệ lấp đầy</span>
                <span className="font-medium text-blue-600">{occupancyRate}%</span>
              </div>
              <Progress value={occupancyRate} className="h-1.5" />
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <CardContent className="p-3 md:p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] md:text-xs font-medium text-gray-500 uppercase tracking-wide">Phòng trống</p>
                <p className="text-2xl md:text-3xl font-bold text-green-600 mt-1">{stats.phongTrong}</p>
                <p className="text-[10px] md:text-xs text-gray-500 mt-1">sẵn sàng cho thuê</p>
              </div>
              <div className="p-2 bg-green-50 rounded-lg">
                <DoorOpen className="h-4 w-4 md:h-5 md:w-5 text-green-600" />
              </div>
            </div>
            {stats.phongBaoTri > 0 && (
              <div className="mt-3 flex items-center gap-1 text-[10px] text-orange-600">
                <Wrench className="h-3 w-3" />
                <span>{stats.phongBaoTri} đang bảo trì</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <CardContent className="p-3 md:p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] md:text-xs font-medium text-gray-500 uppercase tracking-wide">Doanh thu tháng</p>
                <p className="text-xl md:text-2xl font-bold text-gray-900 mt-1">{fmt(stats.doanhThuThang)}</p>
                <p className="text-[10px] md:text-xs text-gray-500 mt-1">Năm: {fmt(stats.doanhThuNam)}</p>
              </div>
              <div className="p-2 bg-emerald-50 rounded-lg">
                <TrendingUp className="h-4 w-4 md:h-5 md:w-5 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={`relative overflow-hidden ${stats.suCoCanXuLy > 0 ? 'border-red-200' : ''}`}>
          <CardContent className="p-3 md:p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] md:text-xs font-medium text-gray-500 uppercase tracking-wide">Sự cố</p>
                <p className={`text-2xl md:text-3xl font-bold mt-1 ${stats.suCoCanXuLy > 0 ? 'text-red-600' : 'text-gray-900'}`}>
                  {stats.suCoCanXuLy}
                </p>
                <p className="text-[10px] md:text-xs text-gray-500 mt-1">cần xử lý</p>
              </div>
              <div className={`p-2 rounded-lg ${stats.suCoCanXuLy > 0 ? 'bg-red-50' : 'bg-gray-50'}`}>
                <AlertTriangle className={`h-4 w-4 md:h-5 md:w-5 ${stats.suCoCanXuLy > 0 ? 'text-red-600' : 'text-gray-400'}`} />
              </div>
            </div>
            {stats.suCoCanXuLy > 0 && (
              <Link href="/dashboard/su-co">
                <div className="mt-2 text-[10px] text-red-600 flex items-center gap-1 hover:underline cursor-pointer">
                  <span>Xem ngay</span><ArrowUpRight className="h-3 w-3" />
                </div>
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Alert row */}
      {(stats.hoaDonSapDenHan > 0 || stats.hopDongSapHetHan > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-4">
          {stats.hoaDonSapDenHan > 0 && (
            <Link href="/dashboard/hoa-don">
              <Card className="border-orange-200 bg-orange-50 hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-3 md:p-4 flex items-center gap-3">
                  <div className="p-2 bg-orange-100 rounded-lg flex-shrink-0">
                    <Calendar className="h-4 w-4 text-orange-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-orange-800">{stats.hoaDonSapDenHan} hóa đơn sắp đến hạn</p>
                    <p className="text-xs text-orange-600">Trong vòng 7 ngày tới</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-orange-500 flex-shrink-0" />
                </CardContent>
              </Card>
            </Link>
          )}
          {stats.hopDongSapHetHan > 0 && (
            <Link href="/dashboard/hop-dong">
              <Card className="border-yellow-200 bg-yellow-50 hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-3 md:p-4 flex items-center gap-3">
                  <div className="p-2 bg-yellow-100 rounded-lg flex-shrink-0">
                    <Clock className="h-4 w-4 text-yellow-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-yellow-800">{stats.hopDongSapHetHan} hợp đồng sắp hết hạn</p>
                    <p className="text-xs text-yellow-600">Trong vòng 30 ngày tới</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-yellow-500 flex-shrink-0" />
                </CardContent>
              </Card>
            </Link>
          )}
        </div>
      )}

      {/* Bottom grid: activities + room stats */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 md:gap-6">
        {/* Recent Activities */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base md:text-lg">Hoạt động gần đây</CardTitle>
                <CardDescription className="text-xs md:text-sm">7 ngày qua</CardDescription>
              </div>
              <Link href="/dashboard/thanh-toan">
                <Button variant="ghost" size="sm" className="text-xs text-gray-500 hover:text-gray-700">
                  Xem tất cả <ArrowUpRight className="h-3 w-3 ml-1" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {stats.recentActivities.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle2 className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-500">Chưa có hoạt động nào trong 7 ngày qua</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.recentActivities.map((activity) => {
                  const bc = badgeConfig[activity.badge];
                  return (
                    <Link key={activity.id} href={activityLink[activity.type]}>
                      <div className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer group">
                        <div className="flex-shrink-0 mt-0.5 p-1.5 bg-gray-100 rounded-lg group-hover:bg-white">
                          {activityIcon[activity.type]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs md:text-sm font-medium text-gray-900 truncate">{activity.title}</p>
                          <p className="text-[10px] md:text-xs text-gray-500 truncate">{activity.description}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] text-white ${bc.color}`}>
                            {bc.icon}
                            <span className="hidden sm:inline">{bc.label}</span>
                          </div>
                          <span className="text-[10px] text-gray-400">{fmtTime(activity.time)}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Room stats */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Thống kê phòng</CardTitle>
            <CardDescription className="text-xs md:text-sm">Tình trạng hiện tại</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: 'Đang thuê', value: stats.phongDangThue, total: stats.tongSoPhong, color: 'bg-blue-500', textColor: 'text-blue-700' },
              { label: 'Phòng trống', value: stats.phongTrong, total: stats.tongSoPhong, color: 'bg-green-500', textColor: 'text-green-700' },
              { label: 'Bảo trì', value: stats.phongBaoTri, total: stats.tongSoPhong, color: 'bg-orange-500', textColor: 'text-orange-700' },
            ].map(({ label, value, total, color, textColor }) => (
              <div key={label}>
                <div className="flex justify-between items-center mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${color}`} />
                    <span className="text-xs md:text-sm text-gray-600">{label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs md:text-sm font-bold ${textColor}`}>{value}</span>
                    <span className="text-[10px] text-gray-400">/ {total}</span>
                  </div>
                </div>
                <Progress value={total > 0 ? (value / total) * 100 : 0} className="h-2" />
              </div>
            ))}

            <div className="pt-3 border-t">
              <div className="flex justify-between items-center">
                <span className="text-xs md:text-sm font-semibold text-gray-700">Doanh thu năm</span>
                <span className="text-sm md:text-base font-bold text-gray-900">{fmt(stats.doanhThuNam)}</span>
              </div>
              <p className="text-[10px] text-gray-400 mt-0.5">{fmtFull(stats.doanhThuNam)}</p>
            </div>

            {/* Quick links */}
            <div className="pt-2 grid grid-cols-2 gap-2">
              <Link href="/dashboard/hoa-don/them-moi">
                <Button variant="outline" size="sm" className="w-full text-xs">
                  <Receipt className="h-3 w-3 mr-1" />Tạo hóa đơn
                </Button>
              </Link>
              <Link href="/dashboard/su-co">
                <Button variant="outline" size="sm" className="w-full text-xs">
                  <Wrench className="h-3 w-3 mr-1" />Sự cố
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
