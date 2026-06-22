'use client';

import { useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { KeyRound, Eye, EyeOff, ShieldAlert, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';

interface PasswordStrength {
  score: number;
  label: string;
  color: string;
}

function checkStrength(pwd: string): PasswordStrength {
  let score = 0;
  if (pwd.length >= 8) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  const labels = ['Rất yếu', 'Yếu', 'Trung bình', 'Mạnh', 'Rất mạnh'];
  const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-blue-500', 'bg-green-500'];
  return { score, label: labels[score], color: colors[score] };
}

export function ForceChangePasswordDialog() {
  const { data: session, update } = useSession();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const canDoi = (session?.user as any)?.canDoiMatKhau === true;
  if (!canDoi) return null;

  const strength = checkStrength(newPassword);
  const rules = [
    { label: 'Ít nhất 8 ký tự', ok: newPassword.length >= 8 },
    { label: 'Có chữ hoa (A-Z)', ok: /[A-Z]/.test(newPassword) },
    { label: 'Có chữ số (0-9)', ok: /[0-9]/.test(newPassword) },
    { label: 'Có ký tự đặc biệt (!@#...)', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];
  const isValid = rules.every(r => r.ok) && newPassword === confirmPassword;

  const handleSubmit = async () => {
    if (!isValid) return;
    setLoading(true);
    try {
      const res = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: 'Hland@123',
          newPassword,
          isForceChange: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Đổi mật khẩu thành công! Đang cập nhật phiên...');
        // Update session để tắt popup
        await update({ canDoiMatKhau: false });
        // Reload để session refresh hoàn toàn
        setTimeout(() => window.location.reload(), 800);
      } else {
        toast.error(data.message || 'Đổi mật khẩu thất bại');
      }
    } catch {
      toast.error('Lỗi kết nối');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={() => {}}>
      <DialogContent
        className="sm:max-w-md"
        onPointerDownOutside={e => e.preventDefault()}
        onEscapeKeyDown={e => e.preventDefault()}
      >
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 bg-orange-100 rounded-full">
              <ShieldAlert className="h-6 w-6 text-orange-600" />
            </div>
            <DialogTitle className="text-lg">Đổi mật khẩu bắt buộc</DialogTitle>
          </div>
          <DialogDescription className="text-sm text-gray-600">
            Tài khoản của bạn đã được Admin reset mật khẩu về mặc định.{' '}
            <span className="font-semibold text-orange-600">
              Vui lòng đặt mật khẩu mới để tiếp tục sử dụng.
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* New password */}
          <div className="space-y-1.5">
            <Label htmlFor="new-pwd" className="text-sm font-medium">
              Mật khẩu mới
            </Label>
            <div className="relative">
              <Input
                id="new-pwd"
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới..."
                className="pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Strength bar */}
            {newPassword && (
              <div className="space-y-1">
                <div className="flex gap-1">
                  {[0,1,2,3].map(i => (
                    <div
                      key={i}
                      className={`h-1.5 flex-1 rounded-full transition-all ${
                        i < strength.score ? strength.color : 'bg-gray-200'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-gray-500">Độ mạnh: <span className="font-medium">{strength.label}</span></p>
              </div>
            )}
          </div>

          {/* Confirm password */}
          <div className="space-y-1.5">
            <Label htmlFor="confirm-pwd" className="text-sm font-medium">
              Xác nhận mật khẩu
            </Label>
            <div className="relative">
              <Input
                id="confirm-pwd"
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới..."
                className="pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirmPassword && newPassword !== confirmPassword && (
              <p className="text-xs text-red-500">Mật khẩu không khớp</p>
            )}
          </div>

          {/* Rules */}
          <div className="bg-gray-50 rounded-lg p-3 space-y-1.5">
            <p className="text-xs font-medium text-gray-600 mb-1">Yêu cầu mật khẩu:</p>
            {rules.map((rule, i) => (
              <div key={i} className="flex items-center gap-2">
                {rule.ok
                  ? <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                  : <XCircle className="h-3.5 w-3.5 text-gray-300 shrink-0" />
                }
                <span className={`text-xs ${rule.ok ? 'text-green-700' : 'text-gray-400'}`}>
                  {rule.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <Button
            variant="outline"
            size="sm"
            className="flex-1 text-xs"
            onClick={() => signOut({ callbackUrl: '/dang-nhap' })}
          >
            Đăng xuất
          </Button>
          <Button
            size="sm"
            className="flex-1"
            disabled={!isValid || loading}
            onClick={handleSubmit}
          >
            {loading ? (
              <><div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white mr-2" />Đang lưu...</>
            ) : (
              <><KeyRound className="h-3.5 w-3.5 mr-1.5" />Đổi mật khẩu</>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
