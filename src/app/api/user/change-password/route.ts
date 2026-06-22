import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import NguoiDung from '@/models/NguoiDung';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { currentPassword, newPassword, isForceChange } = await request.json();

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ message: 'Thiếu thông tin' }, { status: 400 });
    }

    if (newPassword.length < 8) {
      return NextResponse.json({ message: 'Mật khẩu mới phải ít nhất 8 ký tự' }, { status: 400 });
    }

    await dbConnect();
    const user = await NguoiDung.findById(session.user.id).select('+matKhau +password');
    if (!user) {
      return NextResponse.json({ message: 'Không tìm thấy tài khoản' }, { status: 404 });
    }

    // Kiểm tra mật khẩu hiện tại
    const isValid = await user.comparePassword(currentPassword);
    if (!isValid) {
      return NextResponse.json({ message: 'Mật khẩu hiện tại không đúng' }, { status: 400 });
    }

    // Cập nhật mật khẩu mới + tắt flag canDoiMatKhau nếu là force change
    const bcrypt = require('bcryptjs');
    const hashed = await bcrypt.hash(newPassword, 12);

    const updateData: any = {
      matKhau: hashed,
      password: hashed,
      updatedAt: new Date(),
    };

    if (isForceChange) {
      updateData.canDoiMatKhau = false;
    }

    // Dùng updateOne để bypass pre-save hook (tránh hash lại)
    await NguoiDung.findByIdAndUpdate(session.user.id, { $set: updateData });

    return NextResponse.json({ success: true, message: 'Đổi mật khẩu thành công' });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ message: 'Lỗi server' }, { status: 500 });
  }
}
