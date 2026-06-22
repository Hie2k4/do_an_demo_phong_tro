'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { KhachThue } from '@/types';

interface ThemKhachThueDialogProps {
  onKhachThueAdded: (khachThue: KhachThue) => void;
  trigger?: React.ReactNode;
}

export function ThemKhachThueDialog({ onKhachThueAdded, trigger }: ThemKhachThueDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    hoTen: '',
    soDienThoai: '',
    email: '',
    soCMND: '',
    diaChi: '',
    ngheNghiep: '',
    nguonGoc: '',
    ghiChu: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.hoTen.trim() || !formData.soDienThoai.trim()) {
      toast.error('Vui lòng nhập tên và số điện thoại');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/khach-thue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        const result = await response.json();
        toast.success('Đã thêm khách thuê mới');
        setFormData({
          hoTen: '',
          soDienThoai: '',
          email: '',
          soCMND: '',
          diaChi: '',
          ngheNghiep: '',
          nguonGoc: '',
          ghiChu: '',
        });
        setOpen(false);
        onKhachThueAdded(result.data);
      } else {
        const error = await response.json();
        toast.error(error.message || 'Có lỗi xảy ra');
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Có lỗi xảy ra khi thêm khách thuê');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ? (
          trigger
        ) : (
          <Button variant="outline" size="sm" className="gap-2">
            <Plus className="h-4 w-4" />
            Thêm khách thuê mới
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Thêm khách thuê mới</DialogTitle>
          <DialogDescription>
            Thêm thông tin khách thuê mới vào hệ thống
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="hoTen" className="text-sm">Họ tên *</Label>
            <Input
              id="hoTen"
              placeholder="Nhập họ tên"
              value={formData.hoTen}
              onChange={(e) => setFormData(prev => ({ ...prev, hoTen: e.target.value }))}
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="soDienThoai" className="text-sm">Số điện thoại *</Label>
            <Input
              id="soDienThoai"
              placeholder="Nhập số điện thoại"
              value={formData.soDienThoai}
              onChange={(e) => setFormData(prev => ({ ...prev, soDienThoai: e.target.value }))}
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="Nhập email"
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="soCMND" className="text-sm">CMND/CCCD</Label>
            <Input
              id="soCMND"
              placeholder="Nhập CMND/CCCD"
              value={formData.soCMND}
              onChange={(e) => setFormData(prev => ({ ...prev, soCMND: e.target.value }))}
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="diaChi" className="text-sm">Địa chỉ</Label>
            <Input
              id="diaChi"
              placeholder="Nhập địa chỉ"
              value={formData.diaChi}
              onChange={(e) => setFormData(prev => ({ ...prev, diaChi: e.target.value }))}
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ngheNghiep" className="text-sm">Nghề nghiệp</Label>
            <Input
              id="ngheNghiep"
              placeholder="Nhập nghề nghiệp"
              value={formData.ngheNghiep}
              onChange={(e) => setFormData(prev => ({ ...prev, ngheNghiep: e.target.value }))}
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ghiChu" className="text-sm">Ghi chú</Label>
            <Textarea
              id="ghiChu"
              placeholder="Nhập ghi chú"
              value={formData.ghiChu}
              onChange={(e) => setFormData(prev => ({ ...prev, ghiChu: e.target.value }))}
              rows={3}
              className="text-sm resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Đang thêm...
                </>
              ) : (
                'Thêm khách thuê'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
