'use client';

import { useState, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { X, Download } from 'lucide-react';
import { toast } from 'sonner';

const QRCode = dynamic(() => import('qrcode.react').then(mod => mod.default), {
  loading: () => <div className="w-64 h-64 bg-gray-100 rounded flex items-center justify-center">Loading...</div>,
  ssr: false,
});

interface ThongTinQRCodeProps {
  data?: {
    bankName?: string;
    bankAccountNumber?: string;
    accountHolder?: string;
    qrContent?: string;
  };
  onChange?: (data: {
    bankName?: string;
    bankAccountNumber?: string;
    accountHolder?: string;
    qrContent?: string;
  }) => void;
  readOnly?: boolean;
}

export function ThongTinQRCode({ data = {}, onChange, readOnly = false }: ThongTinQRCodeProps) {
  const [formData, setFormData] = useState({
    bankName: data.bankName || '',
    bankAccountNumber: data.bankAccountNumber || '',
    accountHolder: data.accountHolder || '',
    qrContent: data.qrContent || '',
  });

  const [showForm, setShowForm] = useState(!data?.bankName);

  const handleChange = (field: string, value: string) => {
    const newData = { ...formData, [field]: value };
    setFormData(newData);
    onChange?.(newData);
  };

  const generateVietQRContent = () => {
    // Tạo nội dung QR code cho VietQR
    // Format: https://qr.vietcombank.com.vn/
    const bankCode = '970436'; // Ví dụ: VietComBank
    const accountNo = formData.bankAccountNumber;
    const amount = ''; // Để trống nếu không biết số tiền
    const description = `Thanh toan hop dong`;
    
    const qrString = `00020126350014vn.com.vietqr0107${bankCode}${accountNo}${description}520400005303704540${amount}0000000063041DEF`;
    setFormData(prev => ({ ...prev, qrContent: qrString }));
    onChange?.({ ...formData, qrContent: qrString });
  };

  const handleDownloadQR = () => {
    const qrElement = document.getElementById('qr-code-element');
    if (qrElement) {
      const canvas = qrElement.querySelector('canvas');
      if (canvas) {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = `QRCode-${formData.bankAccountNumber}.png`;
        link.click();
        toast.success('Đã tải QR code');
      }
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Thông tin QR Code thanh toán</CardTitle>
        <CardDescription className="text-xs">
          Cài đặt thông tin ngân hàng để tạo QR code thanh toán cho khách hàng
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {!readOnly && (
            <Button
              type="button"
              variant={showForm ? 'outline' : 'secondary'}
              size="sm"
              onClick={() => setShowForm(!showForm)}
            >
              {showForm ? 'Ẩn form' : 'Cập nhật thông tin'}
            </Button>
          )}

          {showForm && !readOnly && (
            <div className="space-y-4 p-4 bg-gray-50 rounded-lg border">
              <div className="space-y-2">
                <Label htmlFor="bankName" className="text-sm">Tên ngân hàng</Label>
                <Input
                  id="bankName"
                  placeholder="VD: VietComBank, Agribank, BIDV..."
                  value={formData.bankName}
                  onChange={(e) => handleChange('bankName', e.target.value)}
                  className="text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bankAccountNumber" className="text-sm">Số tài khoản</Label>
                <Input
                  id="bankAccountNumber"
                  placeholder="Nhập số tài khoản"
                  value={formData.bankAccountNumber}
                  onChange={(e) => handleChange('bankAccountNumber', e.target.value)}
                  className="text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="accountHolder" className="text-sm">Tên chủ tài khoản</Label>
                <Input
                  id="accountHolder"
                  placeholder="Nhập tên chủ tài khoản"
                  value={formData.accountHolder}
                  onChange={(e) => handleChange('accountHolder', e.target.value)}
                  className="text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="qrContent" className="text-sm">Nội dung QR Code</Label>
                <textarea
                  id="qrContent"
                  placeholder="Nội dung QR Code (tự động hoặc nhập thủ công)"
                  value={formData.qrContent}
                  onChange={(e) => handleChange('qrContent', e.target.value)}
                  className="w-full p-2 text-sm border rounded-md resize-none"
                  rows={3}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={generateVietQRContent}
                  disabled={!formData.bankAccountNumber}
                  className="text-xs"
                >
                  Tạo QR tự động
                </Button>
              </div>
            </div>
          )}

          {formData.qrContent && (
            <div className="space-y-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-semibold text-sm mb-2">QR Code thanh toán:</h4>
                  <div id="qr-code-element" className="flex justify-center">
                    <QRCode
                      value={formData.qrContent}
                      size={256}
                      level="H"
                      includeMargin={true}
                    />
                  </div>
                </div>
                <div className="flex-1 ml-4">
                  <div className="text-xs space-y-2">
                    <p><strong>Ngân hàng:</strong> {formData.bankName}</p>
                    <p><strong>Số tài khoản:</strong> {formData.bankAccountNumber}</p>
                    <p><strong>Chủ tài khoản:</strong> {formData.accountHolder}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadQR}
                    className="mt-4 gap-2 text-xs"
                  >
                    <Download className="h-3 w-3" />
                    Tải QR Code
                  </Button>
                </div>
              </div>
            </div>
          )}

          {!formData.qrContent && !showForm && (
            <p className="text-sm text-muted-foreground text-center py-4">
              Chưa có QR Code. Hãy cập nhật thông tin ngân hàng để tạo QR.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
