'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  User, Mail, Phone, MapPin, Calendar, Shield,
  Edit3, Save, X, Camera, Key, Bell, CheckCircle, Eye, EyeOff
} from 'lucide-react';
import { toast } from 'sonner';

interface UserProfile {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  avatar?: string;
  role: string;
  createdAt: string;
  lastLogin?: string;
}

export default function ProfilePage() {
  const { data: session, update } = useSession();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', address: '', avatar: '' });

  // Change password state
  const [pwData, setPwData] = useState({ matKhauCu: '', matKhauMoi: '', xacNhanMatKhau: '' });
  const [pwLoading, setPwLoading] = useState(false);
  const [showPw, setShowPw] = useState({ cu: false, moi: false, xacNhan: false });
  const [pwSuccess, setPwSuccess] = useState(false);

  useEffect(() => { document.title = 'Hồ sơ cá nhân'; }, []);
  useEffect(() => { if (session?.user) fetchProfile(); }, [session]);

  const fetchProfile = async () => {
    try {
      const res = await fetch('/api/user/profile');
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
        setFormData({ name: data.name || '', phone: data.phone || '', address: data.address || '', avatar: data.avatar || '' });
      }
    } catch (e) {
      toast.error('Không thể tải thông tin hồ sơ');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim()) { toast.error('Tên không được để trống'); return; }
    setSaving(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        const updated = await res.json();
        setProfile(updated);
        setIsEditing(false);
        toast.success('Cập nhật hồ sơ thành công');
        await update({ ...session, user: { ...session?.user, name: formData.name, avatar: formData.avatar } });
      } else {
        toast.error('Cập nhật thất bại');
      }
    } catch (e) {
      toast.error('Có lỗi xảy ra');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwData.matKhauMoi !== pwData.xacNhanMatKhau) {
      toast.error('Mật khẩu xác nhận không khớp'); return;
    }
    if (pwData.matKhauMoi.length < 6) {
      toast.error('Mật khẩu mới phải có ít nhất 6 ký tự'); return;
    }
    setPwLoading(true);
    try {
      const res = await fetch('/api/user/change-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pwData),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Đổi mật khẩu thành công!');
        setPwData({ matKhauCu: '', matKhauMoi: '', xacNhanMatKhau: '' });
        setPwSuccess(true);
        setTimeout(() => setPwSuccess(false), 5000);
      } else {
        toast.error(data.error || 'Đổi mật khẩu thất bại');
      }
    } catch (e) {
      toast.error('Có lỗi xảy ra');
    } finally {
      setPwLoading(false);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin': return <Badge variant="destructive">Quản trị viên</Badge>;
      case 'chuNha': return <Badge variant="default">Chủ nhà</Badge>;
      case 'nhanVien': return <Badge variant="secondary">Nhân viên</Badge>;
      default: return <Badge variant="outline">Người dùng</Badge>;
    }
  };

  const getInitials = (name: string) =>
    name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải thông tin...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl md:text-2xl lg:text-3xl font-bold text-gray-900">Hồ sơ cá nhân</h1>
          <p className="text-xs md:text-sm text-gray-600">Quản lý thông tin tài khoản của bạn</p>
        </div>
        {!isEditing && (
          <Button size="sm" onClick={() => setIsEditing(true)}>
            <Edit3 className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Chỉnh sửa</span>
          </Button>
        )}
      </div>

      <Tabs defaultValue="profile" className="space-y-4 md:space-y-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="profile" className="text-xs md:text-sm">
            <User className="h-3 w-3 md:h-4 md:w-4 mr-1 md:mr-2" />Thông tin cá nhân
          </TabsTrigger>
          <TabsTrigger value="security" className="text-xs md:text-sm">
            <Key className="h-3 w-3 md:h-4 md:w-4 mr-1 md:mr-2" />Bảo mật & Mật khẩu
          </TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-4 md:space-y-6">
          <Card>
            <CardHeader className="p-4 md:p-6">
              <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                <User className="h-4 w-4 md:h-5 md:w-5" />Thông tin cơ bản
              </CardTitle>
              <CardDescription className="text-xs md:text-sm">Cập nhật thông tin cá nhân</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 md:space-y-6 p-4 md:p-6">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                <Avatar className="h-16 w-16 md:h-20 md:w-20">
                  <AvatarImage src={formData.avatar} alt={formData.name} />
                  <AvatarFallback className="text-base md:text-lg">{getInitials(formData.name)}</AvatarFallback>
                </Avatar>
                <div className="space-y-2 text-center sm:text-left">
                  <h3 className="text-base md:text-lg font-medium">{formData.name}</h3>
                  {profile?.role && getRoleBadge(profile.role)}
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-xs md:text-sm">Họ và tên *</Label>
                  {isEditing ? (
                    <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Nhập họ và tên" className="text-sm" />
                  ) : (
                    <div className="flex items-center gap-2 p-2 md:p-3 border rounded-md bg-gray-50">
                      <User className="h-3 w-3 md:h-4 md:w-4 text-gray-500" />
                      <span className="text-sm">{formData.name}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs md:text-sm">Email</Label>
                  <div className="flex items-center gap-2 p-2 md:p-3 border rounded-md bg-gray-50">
                    <Mail className="h-3 w-3 md:h-4 md:w-4 text-gray-500" />
                    <span className="text-sm truncate">{profile?.email}</span>
                  </div>
                  <p className="text-[10px] md:text-xs text-gray-500">Email không thể thay đổi</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-xs md:text-sm">Số điện thoại</Label>
                  {isEditing ? (
                    <Input id="phone" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="Nhập số điện thoại" className="text-sm" />
                  ) : (
                    <div className="flex items-center gap-2 p-2 md:p-3 border rounded-md bg-gray-50">
                      <Phone className="h-3 w-3 md:h-4 md:w-4 text-gray-500" />
                      <span className="text-sm">{formData.phone || 'Chưa cập nhật'}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs md:text-sm">Vai trò</Label>
                  <div className="flex items-center gap-2 p-2 md:p-3 border rounded-md bg-gray-50">
                    <Shield className="h-3 w-3 md:h-4 md:w-4 text-gray-500" />
                    {profile?.role && getRoleBadge(profile.role)}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address" className="text-xs md:text-sm">Địa chỉ</Label>
                {isEditing ? (
                  <Textarea id="address" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} placeholder="Nhập địa chỉ" rows={3} className="text-sm" />
                ) : (
                  <div className="flex items-start gap-2 p-2 md:p-3 border rounded-md bg-gray-50">
                    <MapPin className="h-3 w-3 md:h-4 md:w-4 text-gray-500 mt-0.5" />
                    <span className="text-sm">{formData.address || 'Chưa cập nhật'}</span>
                  </div>
                )}
              </div>

              {isEditing && (
                <div className="flex flex-col sm:flex-row gap-2 pt-4">
                  <Button size="sm" onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
                    {saving ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>Đang lưu...</> : <><Save className="h-4 w-4 mr-2" />Lưu thay đổi</>}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => { setFormData({ name: profile?.name || '', phone: profile?.phone || '', address: profile?.address || '', avatar: profile?.avatar || '' }); setIsEditing(false); }} className="w-full sm:w-auto">
                    <X className="h-4 w-4 mr-2" />Hủy
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-4 md:p-6">
              <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                <Calendar className="h-4 w-4 md:h-5 md:w-5" />Thông tin tài khoản
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 md:space-y-4 p-4 md:p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3 w-3 md:h-4 md:w-4 text-gray-500" />
                  <div>
                    <p className="text-xs md:text-sm font-medium">Ngày tạo tài khoản</p>
                    <p className="text-xs md:text-sm text-gray-600">
                      {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString('vi-VN') : 'N/A'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-3 w-3 md:h-4 md:w-4 text-gray-500" />
                  <div>
                    <p className="text-xs md:text-sm font-medium">Lần đăng nhập cuối</p>
                    <p className="text-xs md:text-sm text-gray-600">
                      {profile?.lastLogin ? new Date(profile.lastLogin).toLocaleDateString('vi-VN') : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-4 md:space-y-6">
          <Card>
            <CardHeader className="p-4 md:p-6">
              <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                <Key className="h-4 w-4 md:h-5 md:w-5" />Đổi mật khẩu
              </CardTitle>
              <CardDescription className="text-xs md:text-sm">
                Đặt mật khẩu mạnh để bảo vệ tài khoản của bạn
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 md:p-6">
              {pwSuccess && (
                <Alert className="mb-4 border-green-200 bg-green-50">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-700 text-sm">
                    Đổi mật khẩu thành công! Mật khẩu mới đã được cập nhật.
                  </AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="matKhauCu" className="text-xs md:text-sm font-medium">Mật khẩu hiện tại *</Label>
                  <div className="relative">
                    <Input
                      id="matKhauCu"
                      type={showPw.cu ? 'text' : 'password'}
                      value={pwData.matKhauCu}
                      onChange={(e) => setPwData({ ...pwData, matKhauCu: e.target.value })}
                      placeholder="Nhập mật khẩu hiện tại"
                      required
                      className="text-sm pr-10"
                    />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPw(s => ({ ...s, cu: !s.cu }))}>
                      {showPw.cu ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="matKhauMoi" className="text-xs md:text-sm font-medium">Mật khẩu mới *</Label>
                  <div className="relative">
                    <Input
                      id="matKhauMoi"
                      type={showPw.moi ? 'text' : 'password'}
                      value={pwData.matKhauMoi}
                      onChange={(e) => setPwData({ ...pwData, matKhauMoi: e.target.value })}
                      placeholder="Tối thiểu 6 ký tự"
                      required
                      minLength={6}
                      className="text-sm pr-10"
                    />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPw(s => ({ ...s, moi: !s.moi }))}>
                      {showPw.moi ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {pwData.matKhauMoi && (
                    <div className="flex gap-1 mt-1">
                      {[1,2,3,4].map(i => (
                        <div key={i} className={`h-1 flex-1 rounded-full ${
                          pwData.matKhauMoi.length >= i * 3
                            ? i <= 1 ? 'bg-red-400' : i <= 2 ? 'bg-yellow-400' : i <= 3 ? 'bg-blue-400' : 'bg-green-500'
                            : 'bg-gray-200'
                        }`} />
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="xacNhanMatKhau" className="text-xs md:text-sm font-medium">Xác nhận mật khẩu mới *</Label>
                  <div className="relative">
                    <Input
                      id="xacNhanMatKhau"
                      type={showPw.xacNhan ? 'text' : 'password'}
                      value={pwData.xacNhanMatKhau}
                      onChange={(e) => setPwData({ ...pwData, xacNhanMatKhau: e.target.value })}
                      placeholder="Nhập lại mật khẩu mới"
                      required
                      className={`text-sm pr-10 ${pwData.xacNhanMatKhau && pwData.matKhauMoi !== pwData.xacNhanMatKhau ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
                    />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPw(s => ({ ...s, xacNhan: !s.xacNhan }))}>
                      {showPw.xacNhan ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {pwData.xacNhanMatKhau && pwData.matKhauMoi !== pwData.xacNhanMatKhau && (
                    <p className="text-xs text-red-500">Mật khẩu không khớp</p>
                  )}
                  {pwData.xacNhanMatKhau && pwData.matKhauMoi === pwData.xacNhanMatKhau && (
                    <p className="text-xs text-green-600 flex items-center gap-1"><CheckCircle className="h-3 w-3" />Mật khẩu khớp</p>
                  )}
                </div>

                <div className="pt-2 space-y-3">
                  <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-md space-y-1">
                    <p className="font-medium text-gray-700">Yêu cầu mật khẩu:</p>
                    <ul className="space-y-0.5 ml-2">
                      <li className={`flex items-center gap-1 ${pwData.matKhauMoi.length >= 6 ? 'text-green-600' : 'text-gray-400'}`}>
                        <CheckCircle className="h-3 w-3" />Ít nhất 6 ký tự
                      </li>
                      <li className={`flex items-center gap-1 ${/[A-Z]/.test(pwData.matKhauMoi) ? 'text-green-600' : 'text-gray-400'}`}>
                        <CheckCircle className="h-3 w-3" />Có chữ hoa (khuyến nghị)
                      </li>
                      <li className={`flex items-center gap-1 ${/[0-9]/.test(pwData.matKhauMoi) ? 'text-green-600' : 'text-gray-400'}`}>
                        <CheckCircle className="h-3 w-3" />Có số (khuyến nghị)
                      </li>
                    </ul>
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={pwLoading || !pwData.matKhauCu || !pwData.matKhauMoi || pwData.matKhauMoi !== pwData.xacNhanMatKhau}
                    className="w-full sm:w-auto"
                  >
                    {pwLoading ? (
                      <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>Đang xử lý...</>
                    ) : (
                      <><Key className="h-4 w-4 mr-2" />Đổi mật khẩu</>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
