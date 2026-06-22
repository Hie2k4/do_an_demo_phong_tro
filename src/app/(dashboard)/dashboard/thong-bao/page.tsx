'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';

import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Plus, Search, Edit, Trash2, Bell, Calendar, Users, Send,
  Building2, RefreshCw, AlertTriangle, Clock, CheckCircle2,
  XCircle, MessageSquare, Smartphone, Zap, Info,
} from 'lucide-react';
import { toast } from 'sonner';

interface ThongBao {
  _id?: string;
  tieuDe: string;
  noiDung: string;
  loai: string;
  nguoiGui?: any;
  nguoiNhan: string[];
  phong?: string[];
  toaNha?: string;
  daDoc: string[];
  ngayGui: Date | string;
}

interface SystemNotif {
  id: string;
  type: string;
  title: string;
  message: string;
  priority: string;
  createdAt: string;
  data: any;
}

export default function ThongBaoPage() {
  const { data: session } = useSession();
  const [thongBaoList, setThongBaoList] = useState<ThongBao[]>([]);
  const [systemNotifs, setSystemNotifs] = useState<SystemNotif[]>([]);
  const [toaNhaList, setToaNhaList] = useState<any[]>([]);
  const [phongList, setPhongList] = useState<any[]>([]);
  const [khachThueList, setKhachThueList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingThongBao, setEditingThongBao] = useState<ThongBao | null>(null);
  // Auto SMS state
  const [autoSmsStats, setAutoSmsStats] = useState<any>(null);
  const [sendingAutoSms, setSendingAutoSms] = useState(false);
  // Auto Zalo state
  const [autoZaloStats, setAutoZaloStats] = useState<any>(null);
  const [sendingAutoZalo, setSendingAutoZalo] = useState(false);

  useEffect(() => { document.title = 'Thông báo'; }, []);
  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [tbRes, sysRes, tnRes, phRes, ktRes, smsStatRes, zaloStatRes] = await Promise.all([
        fetch('/api/thong-bao?limit=1000'),
        fetch('/api/notifications?type=all&limit=100'),
        fetch('/api/toa-nha?limit=1000'),
        fetch('/api/phong?limit=1000'),
        fetch('/api/khach-thue?limit=1000'),
        fetch('/api/sms/auto'),
        fetch('/api/zalo/auto'),
      ]);
      if (tbRes.ok) { const d = await tbRes.json(); setThongBaoList(d.data || []); }
      if (sysRes.ok) { const d = await sysRes.json(); setSystemNotifs(d.data || []); }
      if (tnRes.ok) { const d = await tnRes.json(); setToaNhaList(d.data || []); }
      if (phRes.ok) { const d = await phRes.json(); setPhongList(d.data || []); }
      if (ktRes.ok) { const d = await ktRes.json(); setKhachThueList(d.data || []); }
      if (smsStatRes.ok) { const d = await smsStatRes.json(); setAutoSmsStats(d.data); }
      if (zaloStatRes.ok) { const d = await zaloStatRes.json(); setAutoZaloStats(d.data); }
    } catch { toast.error('Không thể tải dữ liệu'); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Xóa thông báo này?')) return;
    try {
      const res = await fetch(`/api/thong-bao?id=${id}`, { method: 'DELETE' });
      if (res.ok) { setThongBaoList(p => p.filter(t => t._id !== id)); toast.success('Đã xóa'); }
      else toast.error('Xóa thất bại');
    } catch { toast.error('Có lỗi xảy ra'); }
  };

  // Gửi SMS nhắc nh tự ng
  const handleAutoSms = async (type: 'all' | 'overdue' | 'expiring') => {
    setSendingAutoSms(true);
    try {
      const res = await fetch('/api/sms/auto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        fetchAll();
      } else {
        toast.error(data.message || 'Gửi SMS thất bại');
      }
    } catch { toast.error('C li xảy ra'); }
    finally { setSendingAutoSms(false); }
  };

  // Gửi Zalo ZNS tự ng
  const handleAutoZalo = async (type: 'all' | 'overdue' | 'expiring') => {
    setSendingAutoZalo(true);
    try {
      const res = await fetch('/api/zalo/auto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        fetchAll();
      } else {
        toast.error(data.message || 'Gửi Zalo thất bại');
      }
    } catch { toast.error('C li xảy ra'); }
    finally { setSendingAutoZalo(false); }
  };

  const filteredThongBao = thongBaoList.filter(tb => {
    const matchSearch = tb.tieuDe.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tb.noiDung.toLowerCase().includes(searchTerm.toLowerCase());
    const matchType = typeFilter === 'all' || tb.loai === typeFilter;
    return matchSearch && matchType;
  });

  const getTypeBadge = (type: string) => {
    const map: Record<string, any> = {
      chung: <Badge>Chung</Badge>,
      hoaDon: <Badge variant="secondary">Hóa đơn</Badge>,
      suCo: <Badge variant="destructive">Sự cố</Badge>,
      hopDong: <Badge className="bg-purple-100 text-purple-800">Hợp đồng</Badge>,
      khac: <Badge variant="outline">Khác</Badge>,
    };
    return map[type] || <Badge variant="outline">{type}</Badge>;
  };

  const getPriorityColor = (priority: string) => ({
    critical: 'bg-red-50 border-red-200',
    high: 'bg-orange-50 border-orange-200',
    medium: 'bg-yellow-50 border-yellow-200',
    low: 'bg-gray-50 border-gray-200',
  }[priority] || 'bg-gray-50 border-gray-200');

  const getSysIcon = (type: string) => {
    switch (type) {
      case 'overdue_invoice': return <XCircle className="h-4 w-4 text-red-500" />;
      case 'expiring_contract': return <Clock className="h-4 w-4 text-orange-500" />;
      case 'pending_issue': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      default: return <Bell className="h-4 w-4 text-blue-500" />;
    }
  };

  const countOverdue = systemNotifs.filter(n => n.type === 'overdue_invoice').length;
  const countExpiring = systemNotifs.filter(n => n.type === 'expiring_contract').length;
  const countPending = systemNotifs.filter(n => n.type === 'pending_issue').length;
  const canSendSms = session?.user?.role !== 'nhanVien';

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded w-48 animate-pulse" />
        <div className="h-96 bg-gray-200 rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Quản lý thông báo</h1>
          <p className="text-xs md:text-sm text-gray-600">Gửi thông báo, SMS và Zalo đến khách thuê</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchAll}>
            <RefreshCw className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Tải lại</span>
          </Button>
          {canSendSms && (
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" onClick={() => setEditingThongBao(null)}>
                  <Plus className="h-4 w-4 sm:mr-2" />
                  <span className="hidden sm:inline">Tạo thông báo</span>
                  <span className="sm:hidden">Tạo</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] md:w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingThongBao ? 'Chỉnh sửa thông báo' : 'Tạo thông báo mới'}</DialogTitle>
                  <DialogDescription>Điền thông tin và chọn cách gửi</DialogDescription>
                </DialogHeader>
                <ThongBaoForm
                  thongBao={editingThongBao}
                  toaNhaList={toaNhaList}
                  phongList={phongList}
                  khachThueList={khachThueList}
                  canSendSms={canSendSms}
                  onClose={() => setIsDialogOpen(false)}
                  onSuccess={() => { setIsDialogOpen(false); fetchAll(); }}
                />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
        <Card className="p-3 md:p-4">
          <div className="flex items-center justify-between">
            <div><p className="text-[10px] md:text-xs text-gray-600">Tổng thông báo</p><p className="text-lg md:text-2xl font-bold">{thongBaoList.length}</p></div>
            <Bell className="h-4 w-4 text-gray-400" />
          </div>
        </Card>
        <Card className="p-3 md:p-4 border-red-200">
          <div className="flex items-center justify-between">
            <div><p className="text-[10px] md:text-xs text-gray-600">Hợp đồng quá hạn</p><p className="text-lg md:text-2xl font-bold text-red-600">{countOverdue}</p></div>
            <XCircle className="h-4 w-4 text-red-500" />
          </div>
        </Card>
        <Card className="p-3 md:p-4 border-orange-200">
          <div className="flex items-center justify-between">
            <div><p className="text-[10px] md:text-xs text-gray-600">HĐ sắp hết hạn</p><p className="text-lg md:text-2xl font-bold text-orange-600">{countExpiring}</p></div>
            <Clock className="h-4 w-4 text-orange-500" />
          </div>
        </Card>
        <Card className="p-3 md:p-4 border-yellow-200">
          <div className="flex items-center justify-between">
            <div><p className="text-[10px] md:text-xs text-gray-600">Sự cố chờ xử lý</p><p className="text-lg md:text-2xl font-bold text-yellow-600">{countPending}</p></div>
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
          </div>
        </Card>
      </div>

      <Tabs defaultValue="thong-bao" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="thong-bao" className="text-xs md:text-sm">
            <Send className="h-3 w-3 mr-1 md:mr-2" />Thông báo ({thongBaoList.length})
          </TabsTrigger>
          <TabsTrigger value="sms" className="text-xs md:text-sm">
            <Smartphone className="h-3 w-3 mr-1 md:mr-2" />SMS
            {(countOverdue + countExpiring) > 0 && (
              <Badge variant="destructive" className="ml-1 h-4 w-4 p-0 flex items-center justify-center text-[9px]">
                {countOverdue + countExpiring}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="zalo" className="text-xs md:text-sm">
            <span className="mr-1"></span>Zalo ZNS
            {(countOverdue + countExpiring) > 0 && (
              <Badge variant="destructive" className="ml-1 h-4 w-4 p-0 flex items-center justify-center text-[9px]">
                {countOverdue + countExpiring}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="canh-bao" className="text-xs md:text-sm">
            <AlertTriangle className="h-3 w-3 mr-1 md:mr-2" />Cảnh báo
            {(countOverdue + countExpiring + countPending) > 0 && (
              <Badge variant="destructive" className="ml-1 h-4 w-4 p-0 flex items-center justify-center text-[9px]">
                {countOverdue + countExpiring + countPending}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/*  Tab Thng bo  */}
        <TabsContent value="thong-bao">
          <Card>
            <CardHeader>
              <CardTitle className="text-base md:text-lg">Danh sách thông báo</CardTitle>
              <CardDescription>{filteredThongBao.length} thông báo</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-3 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input placeholder="Tìm kiếm..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10 text-sm" />
                </div>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-full sm:w-[160px] text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả</SelectItem>
                    <SelectItem value="chung">Chung</SelectItem>
                    <SelectItem value="hoaDon">Hóa đơn</SelectItem>
                    <SelectItem value="suCo">Sự cố</SelectItem>
                    <SelectItem value="hopDong">Hợp đồng</SelectItem>
                    <SelectItem value="khac">Khác</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {filteredThongBao.length === 0 ? (
                <div className="text-center py-10">
                  <Bell className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">Chưa có thông báo nào</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tiêu đề</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead>Người nhận</TableHead>
                        <TableHead>Ngày gửi</TableHead>
                        <TableHead>Đã đọc</TableHead>
                        {canSendSms && <TableHead className="text-right">Thao tác</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredThongBao.map(tb => (
                        <TableRow key={tb._id}>
                          <TableCell>
                            <div className="font-medium text-sm">{tb.tieuDe}</div>
                            <div className="text-xs text-gray-500 truncate max-w-xs">{tb.noiDung}</div>
                          </TableCell>
                          <TableCell>{getTypeBadge(tb.loai)}</TableCell>
                          <TableCell><div className="flex items-center gap-1 text-xs text-gray-600"><Users className="h-3 w-3" />{tb.nguoiNhan?.length || 0} người</div></TableCell>
                          <TableCell className="text-xs text-gray-600">{new Date(tb.ngayGui).toLocaleDateString('vi-VN')}</TableCell>
                          <TableCell><Badge variant={tb.daDoc?.length > 0 ? 'default' : 'secondary'} className="text-xs">{tb.daDoc?.length || 0} đã đọc</Badge></TableCell>
                          {canSendSms && (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button variant="outline" size="sm" onClick={() => { setEditingThongBao(tb); setIsDialogOpen(true); }}><Edit className="h-3 w-3" /></Button>
                                <Button variant="outline" size="sm" onClick={() => handleDelete(tb._id!)} className="text-red-600 hover:bg-red-50"><Trash2 className="h-3 w-3" /></Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/*  Tab SMS  */}
        <TabsContent value="sms" className="space-y-4">
          {/* SMS config notice */}
          <Alert className="border-blue-200 bg-blue-50">
            <Info className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800 text-sm">
              Dịch vụ SMS sử dụng <strong>ESMS.vn</strong>. Điền <code className="bg-blue-100 px-1 rounded text-xs">ESMS_API_KEY</code>, <code className="bg-blue-100 px-1 rounded text-xs">ESMS_SECRET_KEY</code>, <code className="bg-blue-100 px-1 rounded text-xs">ESMS_BRAND_NAME</code> vào <code className="bg-blue-100 px-1 rounded text-xs">.env.local</code> để kích hoạt.
              {' '}<a href="https://esms.vn" target="_blank" rel="noopener noreferrer" className="underline font-medium">Đăng ký ESMS.vn </a>
            </AlertDescription>
          </Alert>

          {/* Auto SMS Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Ha ơn qu hạn */}
            <Card className="border-red-100">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <XCircle className="h-5 w-5 text-red-500" />
                  SMS nhắc hóa đơn qu hạn
                </CardTitle>
                <CardDescription>
                  Gửi SMS khách hàng hóa đơn chưa thanh toán qu hạn
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-red-700">Cần gửi</p>
                    <p className="text-2xl font-bold text-red-600">{autoSmsStats?.overdueInvoices ?? '...'} SMS</p>
                  </div>
                  <XCircle className="h-8 w-8 text-red-300" />
                </div>
                <p className="text-xs text-gray-500">Nội dung mẫu: <em>&quot;[TenCty]: [Tn] ơi, hóa đơn [M] phí [X] đã qu hạn. ần lại: [S tiền]. Vui lòng thanh toán sớm.&quot;</em></p>
                {canSendSms && (
                  <Button
                    className="w-full"
                    variant="destructive"
                    size="sm"
                    disabled={sendingAutoSms || !autoSmsStats?.overdueInvoices}
                    onClick={() => handleAutoSms('overdue')}
                  >
                    {sendingAutoSms ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />Đang gửi...</> : <><Smartphone className="h-4 w-4 mr-2" />Gửi SMS ngay ({autoSmsStats?.overdueInvoices ?? 0})</>}
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Hợp ng sắp hết hạn */}
            <Card className="border-orange-100">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="h-5 w-5 text-orange-500" />
                  SMS nhắc hợp đồng sắp hết hạn
                </CardTitle>
                <CardDescription>
                  Gửi SMS khách hàng hợp đồng hết hạn trong 30 ngày tới
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-orange-700">Cần gửi</p>
                    <p className="text-2xl font-bold text-orange-600">{autoSmsStats?.expiringContracts ?? '...'} SMS</p>
                  </div>
                  <Clock className="h-8 w-8 text-orange-300" />
                </div>
                <p className="text-xs text-gray-500">Nội dung mẫu: <em>&quot;[TenCty]: [Tn] ơi, hợp đồng [M] sẽ hết hạn ngày [X] (còn [N] ngày). Liên hệ quản lý gia hạn.&quot;</em></p>
                {canSendSms && (
                  <Button
                    className="w-full"
                    variant="outline"
                    size="sm"
                    disabled={sendingAutoSms || !autoSmsStats?.expiringContracts}
                    onClick={() => handleAutoSms('expiring')}
                  >
                    {sendingAutoSms ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600 mr-2" />Đang gửi...</> : <><Smartphone className="h-4 w-4 mr-2" />Gửi SMS ngay ({autoSmsStats?.expiringContracts ?? 0})</>}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Gửi tất cả */}
          {canSendSms && (
            <Card>
              <CardContent className="pt-4">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-gray-50 rounded-lg">
                  <div className="text-center sm:text-left">
                    <p className="font-medium text-gray-800">Gửi tất cả SMS nhắc nhở</p>
                    <p className="text-sm text-gray-500">Tổng cộng {autoSmsStats?.totalWillSend ?? 0} SMS sẽ được gửi</p>
                  </div>
                  <Button
                    disabled={sendingAutoSms || !autoSmsStats?.totalWillSend}
                    onClick={() => handleAutoSms('all')}
                    className="w-full sm:w-auto"
                  >
                    {sendingAutoSms
                      ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />Đang gửi...</>
                      : <><Zap className="h-4 w-4 mr-2" />Gửi tất cả ({autoSmsStats?.totalWillSend ?? 0})</>}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/*  Tab Zalo ZNS  */}
        <TabsContent value="zalo" className="space-y-4">
          <ZaloSettings canSendSms={canSendSms} />
        </TabsContent>

                {/*  Tab Cảnh bo  */}
        <TabsContent value="canh-bao">
          <Card>
            <CardHeader>
              <CardTitle className="text-base md:text-lg">Cảnh báo & Nhắc nhở hệ thống</CardTitle>
              <CardDescription>ác vấn đề cần xử lý nhanh chóng</CardDescription>
            </CardHeader>
            <CardContent>
              {systemNotifs.length === 0 ? (
                <div className="text-center py-10">
                  <CheckCircle2 className="h-12 w-12 text-green-400 mx-auto mb-3" />
                  <p className="text-gray-600 font-medium">Không có cảnh báo nào!</p>
                  <p className="text-sm text-gray-500">Mọi thứ đang hoạt động ổn định</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {systemNotifs.map(notif => (
                    <div key={notif.id} className={`flex items-start gap-3 p-3 md:p-4 rounded-lg border ${getPriorityColor(notif.priority)}`}>
                      <div className="flex-shrink-0 mt-0.5">{getSysIcon(notif.type)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-medium text-sm">{notif.title}</span>
                          <Badge variant={notif.priority === 'critical' || notif.priority === 'high' ? 'destructive' : 'secondary'} className="text-[10px]">
                            {notif.priority === 'critical' ? 'Khẩn cấp' : notif.priority === 'high' ? 'Cao' : notif.priority === 'medium' ? 'TB' : 'Thấp'}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-700">{notif.message}</p>
                        {notif.data && (
                          <div className="mt-1 text-[10px] text-gray-500 flex flex-wrap gap-3">
                            {notif.data.maHoaDon && <span>HD: {notif.data.maHoaDon}</span>}
                            {notif.data.maHopDong && <span>HĐ: {notif.data.maHopDong}</span>}
                            {notif.data.phong && <span>Phòng: {notif.data.phong}</span>}
                            {notif.data.daysLeft !== undefined && <span>Còn {notif.data.daysLeft} ngày</span>}
                            {notif.data.conLai !== undefined && <span>Còn lại: {Number(notif.data.conLai).toLocaleString('vi-VN')}</span>}
                          </div>
                        )}
                      </div>
                      <div className="text-[10px] text-gray-400 flex-shrink-0">{new Date(notif.createdAt).toLocaleDateString('vi-VN')}</div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

//  Form tạo/sửa thng bo + SMS 
function ThongBaoForm({ thongBao, toaNhaList, phongList, khachThueList, canSendSms, onClose, onSuccess }: {
  thongBao: ThongBao | null;
  toaNhaList: any[];
  phongList: any[];
  khachThueList: any[];
  canSendSms: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({
    tieuDe: thongBao?.tieuDe || '',
    noiDung: thongBao?.noiDung || '',
    loai: thongBao?.loai || 'chung',
    nguoiNhan: thongBao?.nguoiNhan || [] as string[],
    phong: thongBao?.phong || [] as string[],
    toaNha: thongBao?.toaNha || '',
  });
  const [guiSMS, setGuiSMS] = useState(false);
  const [guiZalo, setGuiZalo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectAll, setSelectAll] = useState(false);
  const [smsResult, setSmsResult] = useState<any>(null);

  const handleSelectAll = (checked: boolean) => {
    setSelectAll(checked);
    setForm(p => ({ ...p, nguoiNhan: checked ? khachThueList.map(k => k._id) : [] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.tieuDe.trim()) { toast.error('Tiêu đề không được để trống'); return; }
    if (!form.noiDung.trim()) { toast.error('Nội dung không được để trống'); return; }
    if (form.nguoiNhan.length === 0) { toast.error('Phải chọn ít nhất 1 người nhận'); return; }

    setSubmitting(true);
    setSmsResult(null);
    try {
      // 1. Lưu thông báo vào DB
      const url = thongBao ? `/api/thong-bao?id=${thongBao._id}` : '/api/thong-bao';
      const method = thongBao ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!data.success) {
        toast.error(data.message || 'Có lỗi xảy ra');
        return;
      }

      toast.success(thongBao ? 'Cập nhật thành công' : 'Tạo thông báo thành công');

      // 2. Gửi Zalo ZNS nếu ược chọn
      if (guiZalo && !thongBao && canSendSms) {
        try {
          const zaloRes = await fetch('/api/zalo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              khachThueIds: form.nguoiNhan,
              loai: 'thongBaoChung',
              noiDung: form.noiDung,
              phuongThuc: 'zns',
            }),
          });
          const zaloData = await zaloRes.json();
          if (zaloData.success) {
            toast.success(`Zalo: ${zaloData.data.success}/${zaloData.data.total} gửi thnh cng`);
          } else {
            toast.error(`Zalo thất bại: ${zaloData.message}`);
          }
        } catch { toast.error('Li gửi Zalo'); }
      }

      // 3. Gửi SMS nếu ược chọn
      if (guiSMS && !thongBao && canSendSms) {
        const smsRes = await fetch('/api/sms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            khachThueIds: form.nguoiNhan,
            noiDung: form.noiDung,
            templateType: 'thongBaoChung',
          }),
        });
        const smsData = await smsRes.json();
        setSmsResult(smsData.data);

        if (smsData.success) {
          toast.success(`SMS: ${smsData.data.success}/${smsData.data.total} gửi thnh cng`);
        } else {
          toast.error(`SMS thất bại: ${smsData.message}`);
        }
        // Đợi 1.5s  user thấy kết quả SMS ri mi ĳng
        setTimeout(() => onSuccess(), 1500);
      } else {
        onSuccess();
      }
    } catch {
      toast.error('C li xảy ra');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label className="text-sm font-medium">Tiêu đề *</Label>
        <Input value={form.tieuDe} onChange={e => setForm(p => ({ ...p, tieuDe: e.target.value }))} placeholder="Nhập tiêu đề" required className="text-sm" />
      </div>

      <div className="space-y-2">
        <Label className="text-sm font-medium">Nội dung *</Label>
        <Textarea value={form.noiDung} onChange={e => setForm(p => ({ ...p, noiDung: e.target.value }))} rows={4} placeholder="Nội dung thông báo..." required className="text-sm" />
        <p className="text-xs text-gray-400 text-right">{form.noiDung.length}/500 ký tự</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-sm font-medium">Loại</Label>
          <Select value={form.loai} onValueChange={v => setForm(p => ({ ...p, loai: v }))}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="chung">Chung</SelectItem>
              <SelectItem value="hoaDon">Hóa đơn</SelectItem>
              <SelectItem value="suCo">Sự cố</SelectItem>
              <SelectItem value="hopDong">Hợp đồng</SelectItem>
              <SelectItem value="khac">Khác</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-sm font-medium">Tòa nhà</Label>
          <Select value={form.toaNha || 'all'} onValueChange={v => setForm(p => ({ ...p, toaNha: v === 'all' ? '' : v }))}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả</SelectItem>
              {toaNhaList.map(tn => <SelectItem key={tn._id} value={tn._id}>{tn.tenToaNha}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium">Người nhận * <span className="text-gray-400 font-normal">({form.nguoiNhan.length} người chọn)</span></Label>
          <div className="flex items-center gap-2">
            <Checkbox id="all" checked={selectAll} onCheckedChange={c => handleSelectAll(c as boolean)} />
            <Label htmlFor="all" className="text-xs cursor-pointer">Chọn tất cả</Label>
          </div>
        </div>
        <div className="border rounded-md p-2 max-h-36 overflow-y-auto">
          {khachThueList.length === 0
            ? <p className="text-xs text-gray-400 text-center py-2">Không có khách thuê</p>
            : <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {khachThueList.map(kt => (
                  <div key={kt._id} className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded">
                    <Checkbox
                      id={`kt-${kt._id}`}
                      checked={form.nguoiNhan.includes(kt._id)}
                      onCheckedChange={c => setForm(p => ({
                        ...p,
                        nguoiNhan: c ? [...p.nguoiNhan, kt._id] : p.nguoiNhan.filter(id => id !== kt._id)
                      }))}
                    />
                    <Label htmlFor={`kt-${kt._id}`} className="text-xs cursor-pointer flex-1 truncate">
                      {kt.hoTen} <span className="text-gray-400">({kt.soDienThoai})</span>
                    </Label>
                  </div>
                ))}
              </div>
          }
        </div>
      </div>

      {/* SMS Toggle - ch hin khi tạo mi, khng hin khi sửa */}
      {!thongBao && canSendSms && (
        <div className={`p-3 rounded-lg border-2 transition-colors ${guiSMS ? 'border-green-400 bg-green-50' : 'border-gray-200 bg-gray-50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className={`h-4 w-4 ${guiSMS ? 'text-green-600' : 'text-gray-400'}`} />
              <div>
                <p className="text-sm font-medium">Gửi SMS km theo</p>
                <p className="text-xs text-gray-500">Gửi tin nhắn SMS ti s in thoại của người nhận</p>
              </div>
            </div>
            <button
                type="button"
                onClick={() => setGuiSMS(!guiSMS)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${guiSMS ? 'bg-green-500' : 'bg-gray-300'}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${guiSMS ? 'translate-x-5' : 'translate-x-1'}`} />
              </button>
          </div>
          {guiSMS && (
            <div className="mt-2 pt-2 border-t border-green-200">
              <p className="text-xs text-green-700">
                Sẽ gửi SMS tời <strong>{form.nguoiNhan.length} người</strong> với nội dung thông báo trên.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Zalo ZNS Toggle */}
      {!thongBao && canSendSms && (
        <div className={`p-3 rounded-lg border-2 transition-colors ${guiZalo ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-gray-50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg"></span>
              <div>
                <p className="text-sm font-medium">Gửi Zalo ZNS km theo</p>
                <p className="text-xs text-gray-500">Gửi qua Zalo tới điện thoại (cần cấu hình ZNS)</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setGuiZalo(!guiZalo)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${guiZalo ? 'bg-blue-500' : 'bg-gray-300'}`}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${guiZalo ? 'translate-x-5' : 'translate-x-1'}`} />
            </button>
          </div>
          {guiZalo && (
            <div className="mt-2 pt-2 border-t border-blue-200">
              <p className="text-xs text-blue-700">
                Sẽ gửi Zalo ZNS tới <strong>{form.nguoiNhan.length} người</strong>. Cần cấu hình template ZNS.
              </p>
            </div>
          )}
        </div>
      )}

      {/* SMS Result */}
      {smsResult && (
        <Alert className={smsResult.failed === 0 ? 'border-green-200 bg-green-50' : 'border-orange-200 bg-orange-50'}>
          <Smartphone className={`h-4 w-4 ${smsResult.failed === 0 ? 'text-green-600' : 'text-orange-600'}`} />
          <AlertDescription className="text-sm">
            SMS: <strong className="text-green-700">{smsResult.success} gửi thành công</strong>
            {smsResult.failed > 0 && <>, <strong className="text-red-600">{smsResult.failed} thất bại</strong></>}
          </AlertDescription>
        </Alert>
      )}

      <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
        <Button type="button" variant="outline" size="sm" onClick={onClose} className="w-full sm:w-auto">Hủy</Button>
        <Button type="submit" size="sm" disabled={submitting} className="w-full sm:w-auto">
          {submitting
            ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />Đang xử l...</>
            : guiSMS
              ? <><Smartphone className="h-4 w-4 mr-2" />{thongBao ? 'Cập nhật' : 'Gửi + SMS'}</>
              : <><Send className="h-4 w-4 mr-2" />{thongBao ? 'Cập nhật' : 'Gửi thng bo'}</>}
        </Button>
      </DialogFooter>
    </form>
  );
}

//  Zalo ZNS Settings & Send Component 
function ZaloSettings({ canSendSms }: { canSendSms: boolean }) {
  const [config, setConfig] = useState({
    accessToken: '',
    templateIdHoaDon: '',
    templateIdHopDong: '',
    templateIdThongBao: '',
    oaName: '',
  });
  const [savedConfig, setSavedConfig] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sending, setSending] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [activeSection, setActiveSection] = useState<'send' | 'settings'>('send');

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [cfgRes, statsRes] = await Promise.all([
        fetch('/api/zalo/config'),
        fetch('/api/zalo/auto'),
      ]);
      if (cfgRes.ok) {
        const d = await cfgRes.json();
        setSavedConfig(d.data);
        setConfig(prev => ({
          ...prev,
          templateIdHoaDon: d.data.templateIdHoaDon || '',
          templateIdHopDong: d.data.templateIdHopDong || '',
          templateIdThongBao: d.data.templateIdThongBao || '',
          oaName: d.data.oaName || '',
        }));
      }
      if (statsRes.ok) {
        const d = await statsRes.json();
        setStats(d.data);
      }
    } catch {}
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/zalo/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Đ lưu cấu hnh Zalo!');
        fetchAll();
        setConfig(prev => ({ ...prev, accessToken: '' }));
      } else {
        toast.error(data.message || 'Li lưu cấu hnh');
      }
    } catch { toast.error('Li kết ni'); }
    setSaving(false);
  };

  const handleTest = async () => {
    if (!testPhone) { toast.error('Nhập s in thoại test'); return; }
    setTesting(true);
    try {
      const res = await fetch(`/api/zalo?phone=${testPhone}&test=1`);
      const data = await res.json();
      if (data.success) toast.success(` Test thnh cng! Kim tra Zalo SĐT ${testPhone}`);
      else toast.error(` ${data.message}`);
    } catch { toast.error('Li test'); }
    setTesting(false);
  };

  const handleAutoSend = async (type: 'all' | 'overdue' | 'expiring') => {
    setSending(true);
    try {
      const res = await fetch('/api/zalo/auto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        fetchAll();
      } else {
        toast.error(data.message || 'Gửi thất bại');
      }
    } catch { toast.error('Lỗi gửi Zalo'); }
    setSending(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const isActive = savedConfig?.isActive;

  return (
    <div className="space-y-4">
      {/* Header status */}
      <div className={`flex items-center justify-between p-4 rounded-xl border-2 ${isActive ? 'border-blue-200 bg-blue-50' : 'border-yellow-200 bg-yellow-50'}`}>
        <div className="flex items-center gap-3">
          <span className="text-2xl"></span>
          <div>
            <p className="font-semibold text-gray-900">
              Zalo ZNS {savedConfig?.oaName ? ` ${savedConfig.oaName}` : ''}
            </p>
            <p className={`text-sm ${isActive ? 'text-blue-700' : 'text-yellow-700'}`}>
              {isActive ? ' Đ cấu hnh, sẵn sng gửi' : '⚠️ Chưa cấu hnh  Điền thng tin bn dưi  bắt ầu'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant={activeSection === 'send' ? 'default' : 'outline'} onClick={() => setActiveSection('send')}>
            Gửi ZNS
          </Button>
          <Button size="sm" variant={activeSection === 'settings' ? 'default' : 'outline'} onClick={() => setActiveSection('settings')}>
            ️ Ci ặt
          </Button>
        </div>
      </div>

      {/*  SEND SECTION  */}
      {activeSection === 'send' && (
        <div className="space-y-4">
          {!isActive && (
            <div className="text-center py-8 text-gray-500">
              <span className="text-4xl block mb-3">️</span>
              <p className="font-medium">Chưa cấu hnh Zalo ZNS</p>
              <p className="text-sm mt-1">Bấm <strong>Cài ặt</strong>  nhập Access Token v Template ID</p>
              <Button className="mt-4" onClick={() => setActiveSection('settings')}>
                Vào Cài đặt ngay 
              </Button>
            </div>
          )}

          {isActive && (
            <>
              {/* Stats cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="border-red-100">
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Hạn thanh toán</p>
                        <p className="text-3xl font-bold text-red-600 mt-1">{stats?.overdueInvoices ?? 0}</p>
                        <p className="text-xs text-gray-400">cần nhắc nhở</p>
                      </div>
                      <div className="p-3 bg-red-100 rounded-full">
                        <XCircle className="h-6 w-6 text-red-500" />
                      </div>
                    </div>
                    <Button
                      className="w-full" variant="destructive" size="sm"
                      disabled={sending || !stats?.overdueInvoices}
                      onClick={() => handleAutoSend('overdue')}
                    >
                      {sending ? <><div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2" />Đang gửi...</> : ` Gửi Zalo (${stats?.overdueInvoices ?? 0})`}
                    </Button>
                  </CardContent>
                </Card>

                <Card className="border-orange-100">
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">HĐ sắp hết hạn</p>
                        <p className="text-3xl font-bold text-orange-600 mt-1">{stats?.expiringContracts ?? 0}</p>
                        <p className="text-xs text-gray-400">trong 30 ngày</p>
                      </div>
                      <div className="p-3 bg-orange-100 rounded-full">
                        <Clock className="h-6 w-6 text-orange-500" />
                      </div>
                    </div>
                    <Button
                      className="w-full bg-orange-500 hover:bg-orange-600 text-white" size="sm"
                      disabled={sending || !stats?.expiringContracts}
                      onClick={() => handleAutoSend('expiring')}
                    >
                      {sending ? <><div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2" />Đang gửi...</> : ` Gửi Zalo (${stats?.expiringContracts ?? 0})`}
                    </Button>
                  </CardContent>
                </Card>

                <Card className="border-blue-100">
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Tổng cần gửi</p>
                        <p className="text-3xl font-bold text-blue-600 mt-1">{stats?.totalWillSend ?? 0}</p>
                        <p className="text-xs text-gray-400">tin ZNS</p>
                      </div>
                      <div className="p-3 bg-blue-100 rounded-full">
                        <span className="text-2xl"></span>
                      </div>
                    </div>
                    <Button
                      className="w-full" size="sm"
                      disabled={sending || !stats?.totalWillSend}
                      onClick={() => handleAutoSend('all')}
                    >
                      {sending ? <><div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2" />Đang gửi...</> : ` Gửi tất cả (${stats?.totalWillSend ?? 0})`}
                    </Button>
                  </CardContent>
                </Card>
              </div>

              {/* Preview tin nhắn */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-gray-700">️ Xem trước nội dung ZNS</CardTitle>
                  <CardDescription className="text-xs">Nội dung sẽ được gửi theo template Zalo Official Account</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gray-50 rounded-xl p-4 border">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
                          {savedConfig?.oaName?.[0] || 'P'}
                        </div>
                        <div>
                          <p className="text-xs font-semibold">{savedConfig?.oaName || 'Phng trọ'}</p>
                          <p className="text-[10px] text-gray-400">Official Account · ZNS</p>
                        </div>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm text-xs text-gray-700 space-y-1 border border-gray-100">
                        <p className="font-medium text-blue-700 text-[11px] uppercase tracking-wide mb-2"> Nhắc thanh toán hạn</p>
                        <p>Xin cho <span className="font-semibold text-gray-900">Nguyễn Văn A</span>,</p>
                        <p>Hạn thanh toán <span className="font-semibold">HD-2024-001</span> phòng <span className="font-semibold">P101</span> đã <span className="text-red-600 font-semibold">QU HẠN</span> thanh toán.</p>
                        <p>Số tiền cần thanh toán lại: <span className="text-red-600 font-semibold">2.500.000</span></p>
                        <p>Hạn thanh toán: <span className="font-semibold">01/01/2025</span></p>
                        <p className="text-gray-500 mt-2">Vui lòng thanh toán sớm để tránh phát sinh phí.</p>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-2 text-center">Template: Hạn thanh toán (ID: {savedConfig?.templateIdHoaDon || ''})</p>
                    </div>

                    <div className="bg-gray-50 rounded-xl p-4 border">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
                          {savedConfig?.oaName?.[0] || 'P'}
                        </div>
                        <div>
                          <p className="text-xs font-semibold">{savedConfig?.oaName || 'Phng trọ'}</p>
                          <p className="text-[10px] text-gray-400">Official Account · ZNS</p>
                        </div>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm text-xs text-gray-700 space-y-1 border border-gray-100">
                        <p className="font-medium text-orange-700 text-[11px] uppercase tracking-wide mb-2">⏰ Nhắc gia hạn hợp đồng</p>
                        <p>Xin cho <span className="font-semibold text-gray-900">Nguyễn Văn A</span>,</p>
                        <p>Hợp đồng <span className="font-semibold">HOP-001</span> phòng <span className="font-semibold">P101</span> sẽ <span className="text-orange-600 font-semibold">HẾT HẠN</span> vào <span className="font-semibold">15/02/2025</span>.</p>
                        <p>ần <span className="text-orange-600 font-semibold">15 ngày</span> để gia hạn.</p>
                        <p className="text-gray-500 mt-2">Vui lòng liên hệ quản lý để gia hạn hợp đồng kịp thời.</p>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-2 text-center">Template: Hợp đồng sắp hết hạn (ID: {savedConfig?.templateIdHopDong || ''})</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/*  SETTINGS SECTION  */}
      {activeSection === 'settings' && (
        <div className="space-y-4">
          {/* Step 1: Access Token */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">1</div>
                <CardTitle className="text-base">Access Token</CardTitle>
                {savedConfig?.hasAccessToken && <Badge variant="default" className="bg-green-600 text-xs"> Đã lưu</Badge>}
              </div>
              <CardDescription className="text-xs mt-1">
                Lấy tại: <a href="https://developers.zalo.me" target="_blank" className="text-blue-600 underline">developers.zalo.me</a>  App  Official Account  <strong>Cài đặt    OA Access Token</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-700">Tên OA (hiển thị trong tin nhắn)</Label>
                <Input
                  placeholder="VD: Phòng trọ Hland"
                  value={config.oaName}
                  onChange={e => setConfig(p => ({ ...p, oaName: e.target.value }))}
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-700">
                  Zalo OA Access Token {savedConfig?.hasAccessToken && <span className="text-green-600">(Đã cài đặt nếu không muốn thay đổi)</span>}
                </Label>
                <div className="relative">
                  <Input
                    type={showToken ? 'text' : 'password'}
                    placeholder={savedConfig?.hasAccessToken ? savedConfig.accessToken : 'Dn Access Token vo Ģy...'}
                    value={config.accessToken}
                    onChange={e => setConfig(p => ({ ...p, accessToken: e.target.value }))}
                    className="text-sm pr-10 font-mono"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    onClick={() => setShowToken(!showToken)}
                  >
                    {showToken ? '' : '️'}
                  </button>
                </div>
                <p className="text-[11px] text-yellow-700 bg-yellow-50 px-2 py-1 rounded">
                  ⚠️ Access Token hết hạn sau <strong>90 ngày</strong>. Khi hết hạn cần lấy token mới v lưu lại.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Step 2: Template IDs */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">2</div>
                <CardTitle className="text-base">Template ID</CardTitle>
              </div>
              <CardDescription className="text-xs mt-1">
                Đăng k template tại: <a href="https://business.zalo.me" target="_blank" className="text-blue-600 underline">business.zalo.me</a>  ZNS  Quản lý template  <strong>Tạo template mới</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Template 1 */}
              <div className="border rounded-lg p-3 space-y-2 bg-red-50 border-red-100">
                <div className="flex items-center gap-2">
                  <span className="text-red-600"></span>
                  <Label className="text-xs font-semibold text-red-800">Template: Hóa đơn quá hạn</Label>
                  {config.templateIdHoaDon && <Badge variant="outline" className="text-xs border-green-400 text-green-700"></Badge>}
                </div>
                <Input
                  placeholder="Template ID (VD: 246683)"
                  value={config.templateIdHoaDon}
                  onChange={e => setConfig(p => ({ ...p, templateIdHoaDon: e.target.value }))}
                  className="text-sm font-mono"
                />
                <div className="bg-white rounded p-2 border border-red-100 text-xs text-gray-600">
                  <p className="font-medium mb-1 text-red-700"> Nội dung template cần đăng ký với Zalo:</p>
                  <pre className="whitespace-pre-wrap font-sans">{`Xin cho {{ten_khach}},
Hóa đơn {{ma_hoa_don}} phong {{ma_phong}} đã QUÁ HẠN thanh toán.
Số tiền còn lại: {{so_tien}}
Hạn thanh toán: {{han_thanh_toan}}
Vui lòng thanh toán sớm.`}</pre>
                </div>
              </div>

              {/* Template 2 */}
              <div className="border rounded-lg p-3 space-y-2 bg-orange-50 border-orange-100">
                <div className="flex items-center gap-2">
                  <span className="text-orange-600"></span>
                  <Label className="text-xs font-semibold text-orange-800">Template: Hợp đồnng sắp hết hạn</Label>
                  {config.templateIdHopDong && <Badge variant="outline" className="text-xs border-green-400 text-green-700"></Badge>}
                </div>
                <Input
                  placeholder="Template ID (VD: 246684)"
                  value={config.templateIdHopDong}
                  onChange={e => setConfig(p => ({ ...p, templateIdHopDong: e.target.value }))}
                  className="text-sm font-mono"
                />
                <div className="bg-white rounded p-2 border border-orange-100 text-xs text-gray-600">
                  <p className="font-medium mb-1 text-orange-700"> Nội dung template cần đăng ký với Zalo:</p>
                  <pre className="whitespace-pre-wrap font-sans">{`Xin thông báo {{ten_khach}},
Hợp đồng {{ma_hop_dong}} phòng {{ma_phong}} sẽ HẾT HẠN vào {{ngay_het_han}} (còn {{so_ngay_con_lai}} ngày).
Vui lòng liên hệ quản lý để gia hạn.`}</pre>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Save button */}
          <div className="flex gap-3">
            <Button className="flex-1" onClick={handleSave} disabled={saving}>
              {saving ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />Đang lưu...</> : ' Lưu cấu hnh'}
            </Button>
            {isActive && (
              <Button variant="outline" onClick={() => setActiveSection('send')}>
                Quay lại Gửi ZNS
              </Button>
            )}
          </div>

          {/* Step 3: Test */}
          {isActive && (
            <Card className="border-green-100 bg-green-50">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-green-600 text-white text-xs font-bold flex items-center justify-center">3</div>
                  <CardTitle className="text-base text-green-800">Kiểm tra gửi thử</CardTitle>
                </div>
                <CardDescription className="text-xs text-green-700">Gửi ZNS test tin nhắn điện thoại của bạn kiểm tra</CardDescription>
              </CardHeader> 
              <CardContent>
                <div className="flex gap-2">
                  <Input
                    placeholder="Nhập SĐT test (VD: 0901234567)"
                    value={testPhone}
                    onChange={e => setTestPhone(e.target.value)}
                    className="text-sm flex-1"
                  />
                  <Button onClick={handleTest} disabled={testing || !testPhone} className="bg-green-600 hover:bg-green-700 whitespace-nowrap">
                    {testing ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> : ' Gửi test'}
                  </Button>
                </div>
                <p className="text-xs text-green-600 mt-2">
                   Mỗi lần test sẽ trừ 1 tin ZNS từ tài khoản (khoảng 100-300)
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
