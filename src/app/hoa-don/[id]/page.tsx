'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Download, Receipt, Calendar, CreditCard, ArrowLeft,
  Loader2, QrCode, CheckCircle2, Clock, AlertCircle,
  Zap, Droplets, Home, Printer,
} from 'lucide-react';
import { HoaDon, ThanhToan, Phong, KhachThue } from '@/types';
import { toast } from 'sonner';

const getPhongName = (p: string | Phong) =>
  typeof p === 'object' && p?.maPhong ? p.maPhong : 'N/A';

const getKhachThueName = (k: string | KhachThue) =>
  typeof k === 'object' && (k as any)?.hoTen ? (k as any).hoTen : 'N/A';

const getKhachThuePhone = (k: string | KhachThue) =>
  typeof k === 'object' && (k as any)?.soDienThoai ? (k as any).soDienThoai : '';

const formatCurrency = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n || 0);

const formatNumber = (n: number) =>
  new Intl.NumberFormat('vi-VN').format(n || 0);

const getStatusInfo = (status: string) => {
  switch (status) {
    case 'daThanhToan': return { label: 'Đã thanh toán', color: 'bg-green-100 text-green-800 border-green-200', icon: <CheckCircle2 className="h-4 w-4" /> };
    case 'daThanhToanMotPhan': return { label: 'Thanh toán một phần', color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: <Clock className="h-4 w-4" /> };
    case 'quaHan': return { label: 'Quá hạn', color: 'bg-red-100 text-red-800 border-red-200', icon: <AlertCircle className="h-4 w-4" /> };
    default: return { label: 'Chưa thanh toán', color: 'bg-orange-100 text-orange-800 border-orange-200', icon: <Clock className="h-4 w-4" /> };
  }
};

const getMethodLabel = (m: string) =>
  ({ tienMat: 'Tiền mặt', chuyenKhoan: 'Chuyển khoản', viDienTu: 'Ví điện tử' }[m] || m);

// ── jsPDF text-based export (no html2canvas, no popup, works everywhere) ────
async function exportPDF(hoaDon: HoaDon, thanhToanList: ThanhToan[]) {
  const { default: jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const pageW = 210;
  const margin = 15;
  const contentW = pageW - margin * 2;
  let y = 20;

  const LINE = 5;
  const addLine = (n = 1) => { y += LINE * n; };

  // Helper: draw horizontal line
  const hline = (thickness = 0.3, color = [200, 200, 200]) => {
    doc.setDrawColor(color[0], color[1], color[2]);
    doc.setLineWidth(thickness);
    doc.line(margin, y, pageW - margin, y);
    addLine(0.5);
  };

  // Helper: right-aligned text
  const textRight = (text: string, yPos: number) => {
    doc.text(text, pageW - margin, yPos, { align: 'right' });
  };

  // Helper: two-column row
  const row2 = (left: string, right: string, bold = false) => {
    if (bold) doc.setFont('helvetica', 'bold');
    else doc.setFont('helvetica', 'normal');
    doc.text(left, margin, y);
    textRight(right, y);
    addLine();
  };

  const fmt = (n: number) => `${formatNumber(n)} d`;

  // ── HEADER ──────────────────────────────────────────────────
  doc.setFillColor(37, 99, 235); // blue-600
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('HOA DON THUE PHONG', pageW / 2, 9, { align: 'center' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('HE THONG QUAN LY PHONG TRO', pageW / 2, 14, { align: 'center' });

  y = 25;
  doc.setTextColor(0, 0, 0);

  // Invoice ID + status
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(hoaDon.maHoaDon, margin, y);

  const statusLabel = {
    daThanhToan: 'DA THANH TOAN',
    daThanhToanMotPhan: 'THANH TOAN 1 PHAN',
    quaHan: 'QUA HAN',
    chuaThanhToan: 'CHUA THANH TOAN',
  }[hoaDon.trangThai] || hoaDon.trangThai;

  const statusColor: [number,number,number] = hoaDon.trangThai === 'daThanhToan'
    ? [22, 163, 74] : hoaDon.trangThai === 'quaHan'
    ? [220, 38, 38] : [234, 88, 12];

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...statusColor);
  textRight(`[ ${statusLabel} ]`, y);
  doc.setTextColor(0, 0, 0);

  addLine(1.5);
  hline(0.5, [37, 99, 235]);
  addLine(0.5);

  // ── INFO SECTION ────────────────────────────────────────────
  doc.setFontSize(9);
  const colMid = margin + contentW / 2 + 5;

  // Left column
  doc.setFont('helvetica', 'bold');
  doc.text('THONG TIN PHONG', margin, y);
  // Right column
  doc.text('THONG TIN THANH TOAN', colMid, y);
  addLine(1.2);

  doc.setFont('helvetica', 'normal');
  const infoLeft = [
    ['Phong:', getPhongName(hoaDon.phong)],
    ['Khach thue:', getKhachThueName(hoaDon.khachThue)],
    ...(getKhachThuePhone(hoaDon.khachThue) ? [['SDT:', getKhachThuePhone(hoaDon.khachThue)]] : []),
  ];
  const infoRight = [
    ['Ky:', `Thang ${hoaDon.thang}/${hoaDon.nam}`],
    ['Han nop:', new Date(hoaDon.hanThanhToan).toLocaleDateString('vi-VN')],
    ['Ngay xuat:', new Date().toLocaleDateString('vi-VN')],
  ];

  const maxRows = Math.max(infoLeft.length, infoRight.length);
  for (let i = 0; i < maxRows; i++) {
    if (infoLeft[i]) {
      doc.setFont('helvetica', 'bold');
      doc.text(infoLeft[i][0], margin, y);
      doc.setFont('helvetica', 'normal');
      doc.text(infoLeft[i][1], margin + 22, y);
    }
    if (infoRight[i]) {
      doc.setFont('helvetica', 'bold');
      doc.text(infoRight[i][0], colMid, y);
      doc.setFont('helvetica', 'normal');
      doc.text(infoRight[i][1], colMid + 20, y);
    }
    addLine();
  }

  addLine(0.5);
  hline();

  // ── ELECTRICITY & WATER ─────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('CHI SO DIEN NUOC', margin, y);
  addLine(1.2);

  // Two boxes
  const boxW = contentW / 2 - 3;
  doc.setFillColor(254, 252, 232);
  doc.roundedRect(margin, y - 3, boxW, 22, 2, 2, 'F');
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(margin + boxW + 6, y - 3, boxW, 22, 2, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('DIEN', margin + 3, y + 2);
  doc.text('NUOC', margin + boxW + 9, y + 2);

  doc.setFont('helvetica', 'normal');
  addLine(1.5);
  const dienRows = [
    [`Chi so dau: ${hoaDon.chiSoDienBanDau || 0} kWh`, `Chi so dau: ${hoaDon.chiSoNuocBanDau || 0} m3`],
    [`Chi so cuoi: ${hoaDon.chiSoDienCuoiKy || 0} kWh`, `Chi so cuoi: ${hoaDon.chiSoNuocCuoiKy || 0} m3`],
    [`Su dung: ${hoaDon.soDien || 0} kWh`, `Su dung: ${hoaDon.soNuoc || 0} m3`],
  ];
  for (const [left, right] of dienRows) {
    doc.text(left, margin + 3, y);
    doc.text(right, margin + boxW + 9, y);
    addLine();
  }

  addLine(0.8);
  hline();

  // ── INVOICE DETAILS ─────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('CHI TIET HOA DON', margin, y);
  addLine(1.2);

  // Table header
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y - 3, contentW, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Khoan muc', margin + 2, y + 1);
  textRight('So tien', y + 1);
  addLine(1);

  doc.setFont('helvetica', 'normal');
  const items = [
    ['Tien phong', fmt(hoaDon.tienPhong)],
    [`Tien dien (${hoaDon.soDien || 0} kWh)`, fmt(hoaDon.tienDien)],
    [`Tien nuoc (${hoaDon.soNuoc || 0} m3)`, fmt(hoaDon.tienNuoc)],
    ...(hoaDon.phiDichVu || []).map((phi: any) => [phi.ten, fmt(phi.gia)]),
  ];

  for (const [label, amount] of items) {
    doc.setDrawColor(240, 240, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y + 2, pageW - margin, y + 2);
    doc.text(label, margin + 2, y);
    textRight(amount, y);
    addLine();
  }

  addLine(0.5);
  hline(0.6, [37, 99, 235]);

  // ── SUMMARY ─────────────────────────────────────────────────
  doc.setFillColor(240, 253, 244);
  doc.rect(margin, y, contentW, hoaDon.daThanhToan > 0 ? 20 : 12, 'F');
  addLine(0.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Tong tien:', margin + 2, y + 3);
  textRight(fmt(hoaDon.tongTien), y + 3);

  if (hoaDon.daThanhToan > 0) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(22, 163, 74);
    doc.text('Da thanh toan:', margin + 2, y + 9);
    textRight(`- ${fmt(hoaDon.daThanhToan)}`, y + 9);
    doc.setTextColor(0, 0, 0);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(hoaDon.conLai > 0 ? 220 : 22, hoaDon.conLai > 0 ? 38 : 163, hoaDon.conLai > 0 ? 38 : 74);
  const remY = hoaDon.daThanhToan > 0 ? y + 16 : y + 9;
  doc.text('Con lai:', margin + 2, remY);
  textRight(fmt(hoaDon.conLai), remY);
  doc.setTextColor(0, 0, 0);

  y = remY + 8;
  hline();

  // ── PAYMENT HISTORY ─────────────────────────────────────────
  if (thanhToanList.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('LICH SU THANH TOAN', margin, y);
    addLine(1.2);

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 3, contentW, 6, 'F');
    doc.setFontSize(8);
    doc.text('Ngay', margin + 2, y + 1);
    doc.text('Phuong thuc', margin + 28, y + 1);
    textRight('So tien', y + 1);
    addLine(1);

    doc.setFont('helvetica', 'normal');
    for (const tt of thanhToanList) {
      doc.text(new Date(tt.ngayThanhToan).toLocaleDateString('vi-VN'), margin + 2, y);
      doc.text(getMethodLabel(tt.phuongThuc), margin + 28, y);
      doc.setTextColor(22, 163, 74);
      textRight(fmt(tt.soTien), y);
      doc.setTextColor(0, 0, 0);
      doc.setDrawColor(240, 240, 240);
      doc.setLineWidth(0.2);
      doc.line(margin, y + 2, pageW - margin, y + 2);
      addLine();
    }
    hline();
  }

  // ── NOTES ───────────────────────────────────────────────────
  if (hoaDon.ghiChu) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(`Ghi chu: ${hoaDon.ghiChu}`, margin, y);
    addLine(1.5);
    doc.setTextColor(0, 0, 0);
  }

  // ── FOOTER / SIGNATURES ─────────────────────────────────────
  // Make sure we're not past page bottom
  if (y > 240) { doc.addPage(); y = 20; }

  y = Math.max(y + 5, 245);
  hline(0.3);
  addLine(0.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Chu nha', margin + 20, y, { align: 'center' });
  doc.text('Khach thue', pageW - margin - 20, y, { align: 'center' });
  addLine(5);
  doc.text('________________', margin + 20, y, { align: 'center' });
  doc.text('________________', pageW - margin - 20, y, { align: 'center' });

  // Footer
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text(
    `Xuat luc: ${new Date().toLocaleString('vi-VN')} | Ma hoa don: ${hoaDon.maHoaDon}`,
    pageW / 2,
    290,
    { align: 'center' }
  );

  // ── SAVE ────────────────────────────────────────────────────
  doc.save(`hoa-don-${hoaDon.maHoaDon}.pdf`);
}

export default function PublicInvoicePage() {
  const params = useParams();
  const hoaDonId = params.id as string;

  const [hoaDon, setHoaDon] = useState<HoaDon | null>(null);
  const [thanhToanList, setThanhToanList] = useState<ThanhToan[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (hoaDonId) fetchInvoiceData(); }, [hoaDonId]);

  const fetchInvoiceData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/hoa-don-public/${hoaDonId}`);
      if (res.ok) {
        const result = await res.json();
        if (result.success) {
          setHoaDon(result.data.hoaDon);
          setThanhToanList(result.data.thanhToanList || []);
        } else {
          setError(result.message || 'Không thể tải hóa đơn');
        }
      } else {
        setError('Không thể tải hóa đơn');
      }
    } catch {
      setError('Có lỗi xảy ra');
    } finally {
      setLoading(false);
    }
  };

  const handleExportPDF = async () => {
    if (!hoaDon) return;
    setExporting(true);
    try {
      await exportPDF(hoaDon, thanhToanList);
      toast.success('Đã xuất PDF thành công!');
    } catch (err) {
      console.error('PDF error:', err);
      toast.error('Có lỗi khi xuất PDF. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Đang tải hóa đơn...</p>
        </div>
      </div>
    );
  }

  if (error || !hoaDon) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center text-red-600">Không tìm thấy hóa đơn</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-gray-600 mb-4">{error || 'Hóa đơn không tồn tại hoặc đã bị xóa'}</p>
            <Button onClick={() => window.history.back()} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />Quay lại
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statusInfo = getStatusInfo(hoaDon.trangThai);

  return (
    <div className="min-h-screen bg-gray-50 py-6 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Action bar */}
        <div className="flex items-center justify-between mb-6">
          <Button variant="outline" size="sm" onClick={() => window.history.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" />Quay lại
          </Button>
          <Button onClick={handleExportPDF} disabled={exporting} className="bg-blue-600 hover:bg-blue-700">
            {exporting
              ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Đang xuất...</>
              : <><Download className="h-4 w-4 mr-2" />Tải PDF</>}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* ── Main Invoice Card ── */}
          <div className="lg:col-span-2">
            <Card className="shadow-md">
              <CardHeader className="border-b pb-6">
                <div className="text-center space-y-2">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Home className="h-6 w-6 text-blue-600" />
                    <span className="text-lg font-bold text-blue-600">PHÒNG TRỌ</span>
                  </div>
                  <h1 className="text-2xl font-bold text-gray-900">HÓA ĐƠN THUÊ PHÒNG</h1>
                  <p className="text-base text-gray-500 font-mono">{hoaDon.maHoaDon}</p>
                  <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border ${statusInfo.color}`}>
                    {statusInfo.icon}{statusInfo.label}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-6 space-y-6">
                {/* Thông tin */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-2">
                    <h3 className="font-semibold text-gray-800 border-b pb-1">Thông tin phòng</h3>
                    <div className="space-y-1 text-gray-600">
                      <div><span className="font-medium">Phòng:</span> {getPhongName(hoaDon.phong)}</div>
                      <div><span className="font-medium">Khách thuê:</span> {getKhachThueName(hoaDon.khachThue)}</div>
                      {getKhachThuePhone(hoaDon.khachThue) && (
                        <div><span className="font-medium">SĐT:</span> {getKhachThuePhone(hoaDon.khachThue)}</div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-semibold text-gray-800 border-b pb-1">Thời gian</h3>
                    <div className="space-y-1 text-gray-600">
                      <div><span className="font-medium">Kỳ:</span> Tháng {hoaDon.thang}/{hoaDon.nam}</div>
                      <div><span className="font-medium">Hạn nộp:</span> {new Date(hoaDon.hanThanhToan).toLocaleDateString('vi-VN')}</div>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Chỉ số */}
                <div>
                  <h3 className="font-semibold text-gray-800 mb-3">Chỉ số điện nước</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="bg-yellow-50 rounded-lg p-3 border border-yellow-100">
                      <div className="flex items-center gap-1.5 mb-2 font-medium text-yellow-800"><Zap className="h-4 w-4" />Điện</div>
                      <div className="space-y-1 text-gray-600">
                        <div className="flex justify-between"><span>Đầu kỳ:</span><span>{hoaDon.chiSoDienBanDau || 0} kWh</span></div>
                        <div className="flex justify-between"><span>Cuối kỳ:</span><span>{hoaDon.chiSoDienCuoiKy || 0} kWh</span></div>
                        <div className="flex justify-between font-semibold border-t pt-1"><span>Sử dụng:</span><span>{hoaDon.soDien || 0} kWh</span></div>
                      </div>
                    </div>
                    <div className="bg-blue-50 rounded-lg p-3 border border-blue-100">
                      <div className="flex items-center gap-1.5 mb-2 font-medium text-blue-800"><Droplets className="h-4 w-4" />Nước</div>
                      <div className="space-y-1 text-gray-600">
                        <div className="flex justify-between"><span>Đầu kỳ:</span><span>{hoaDon.chiSoNuocBanDau || 0} m³</span></div>
                        <div className="flex justify-between"><span>Cuối kỳ:</span><span>{hoaDon.chiSoNuocCuoiKy || 0} m³</span></div>
                        <div className="flex justify-between font-semibold border-t pt-1"><span>Sử dụng:</span><span>{hoaDon.soNuoc || 0} m³</span></div>
                      </div>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Chi tiết */}
                <div>
                  <h3 className="font-semibold text-gray-800 mb-3">Chi tiết hóa đơn</h3>
                  <div className="space-y-2 text-sm">
                    {[
                      ['Tiền phòng', hoaDon.tienPhong],
                      [`Tiền điện (${hoaDon.soDien || 0} kWh)`, hoaDon.tienDien],
                      [`Tiền nước (${hoaDon.soNuoc || 0} m³)`, hoaDon.tienNuoc],
                      ...(hoaDon.phiDichVu || []).map((p: any) => [p.ten, p.gia]),
                    ].map(([label, amount], i) => (
                      <div key={i} className="flex justify-between py-1 border-b border-gray-100">
                        <span className="text-gray-600">{label as string}</span>
                        <span className="font-medium">{formatCurrency(amount as number)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Tổng kết */}
                <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex justify-between text-lg font-bold text-gray-900">
                    <span>Tổng tiền</span>
                    <span>{formatCurrency(hoaDon.tongTien)}</span>
                  </div>
                  {hoaDon.daThanhToan > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>Đã thanh toán</span>
                      <span>- {formatCurrency(hoaDon.daThanhToan)}</span>
                    </div>
                  )}
                  <div className={`flex justify-between font-semibold text-base border-t pt-2 ${hoaDon.conLai > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    <span>Còn lại</span>
                    <span>{formatCurrency(hoaDon.conLai)}</span>
                  </div>
                </div>

                {hoaDon.ghiChu && (
                  <div className="text-sm text-gray-500 bg-gray-50 p-3 rounded-lg">
                    <span className="font-medium">Ghi chú: </span>{hoaDon.ghiChu}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ── Sidebar ── */}
          <div className="space-y-4">
            {/* QR chuyển khoản */}
            {hoaDon.conLai > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <QrCode className="h-4 w-4" />Quét mã chuyển khoản
                  </CardTitle>
                  <CardDescription className="text-xs">MB Bank · VietQR</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <img
                    src={`https://img.vietqr.io/image/970422-7320012003-compact2.png?amount=${hoaDon.conLai}&addInfo=${encodeURIComponent('Thanh toan ' + hoaDon.maHoaDon)}&accountName=CHU%20TRO`}
                    alt="QR Code"
                    className="w-full border rounded-lg"
                  />
                  <div className="text-xs text-gray-600 space-y-1 bg-blue-50 p-2 rounded-lg">
                    <div><span className="font-medium">NH:</span> MB Bank</div>
                    <div><span className="font-medium">STK:</span> <span className="font-mono">7320012003</span></div>
                    <div><span className="font-medium">Tên:</span> CHU TRO</div>
                    <div><span className="font-medium">Số tiền:</span> <span className="text-red-600 font-bold">{formatCurrency(hoaDon.conLai)}</span></div>
                    <div><span className="font-medium">ND:</span> <span className="text-blue-600">Thanh toan {hoaDon.maHoaDon}</span></div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Lịch sử thanh toán */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />Lịch sử thanh toán
                </CardTitle>
                <CardDescription className="text-xs">{thanhToanList.length} giao dịch</CardDescription>
              </CardHeader>
              <CardContent>
                {thanhToanList.length === 0 ? (
                  <div className="text-center text-gray-400 py-4">
                    <Receipt className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-xs">Chưa có giao dịch</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {thanhToanList.map((tt) => (
                      <div key={tt._id} className="text-xs border rounded-lg p-3 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-gray-500">{getMethodLabel(tt.phuongThuc)}</span>
                          <span className="font-bold text-green-600">{formatCurrency(tt.soTien)}</span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-400">
                          <Calendar className="h-3 w-3" />
                          {new Date(tt.ngayThanhToan).toLocaleDateString('vi-VN')}
                        </div>
                        {tt.thongTinChuyenKhoan && (
                          <div className="text-gray-400">{tt.thongTinChuyenKhoan.nganHang} · {tt.thongTinChuyenKhoan.soGiaoDich}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Nút tải PDF lần 2 cho mobile */}
            <Button onClick={handleExportPDF} disabled={exporting} className="w-full bg-blue-600 hover:bg-blue-700">
              {exporting
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Đang xuất...</>
                : <><Download className="h-4 w-4 mr-2" />Tải PDF</>}
            </Button>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          Vui lòng thanh toán đúng số tiền và nội dung để được xác nhận tự động
        </p>
      </div>
    </div>
  );
}
