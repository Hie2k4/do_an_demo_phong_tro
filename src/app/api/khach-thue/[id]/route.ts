import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import KhachThue from '@/models/KhachThue';
import { z } from 'zod';

const khachThueSchema = z.object({
  hoTen: z.string().min(2, 'Họ tên phải có ít nhất 2 ký tự'),
  soDienThoai: z.string().regex(/^[0-9]{10,11}$/, 'Số điện thoại không hợp lệ'),
  email: z.string().email('Email không hợp lệ').optional().or(z.literal('')),
  cccd: z.string().regex(/^[0-9]{12}$/, 'CCCD phải có 12 chữ số'),
  ngaySinh: z.string().min(1, 'Ngày sinh là bắt buộc'),
  gioiTinh: z.enum(['nam', 'nu', 'khac']),
  queQuan: z.string().min(1, 'Quê quán là bắt buộc'),
  anhCCCD: z.object({
    matTruoc: z.string().optional(),
    matSau: z.string().optional(),
  }).optional(),
  ngheNghiep: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    await dbConnect();
    const { id } = await params;

    const khachThue = await KhachThue.findById(id);
    if (!khachThue) return NextResponse.json({ message: 'Không tìm thấy' }, { status: 404 });

    return NextResponse.json({ success: true, data: khachThue });
  } catch (error) {
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const validatedData = khachThueSchema.parse(body);

    await dbConnect();
    const { id } = await params;

    const existing = await KhachThue.findOne({
      _id: { $ne: id },
      $or: [
        { soDienThoai: validatedData.soDienThoai },
        { cccd: validatedData.cccd },
      ],
    });

    if (existing) {
      return NextResponse.json(
        { message: 'Số điện thoại hoặc CCCD đã được sử dụng' },
        { status: 400 }
      );
    }

    const updated = await KhachThue.findByIdAndUpdate(
      id,
      {
        ...validatedData,
        ngaySinh: new Date(validatedData.ngaySinh),
        anhCCCD: validatedData.anhCCCD || { matTruoc: '', matSau: '' },
        email: validatedData.email || undefined,
      },
      { new: true, runValidators: true }
    );

    if (!updated) return NextResponse.json({ message: 'Không tìm thấy' }, { status: 404 });

    return NextResponse.json({ success: true, data: updated, message: 'Cập nhật thành công' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: error.errors[0].message }, { status: 400 });
    }
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    if (session.user.role === 'nhanVien') {
      return NextResponse.json({ message: 'Bạn không có quyền xóa khách thuê' }, { status: 403 });
    }

    await dbConnect();
    const { id } = await params;

    const khachThue = await KhachThue.findById(id);
    if (!khachThue) return NextResponse.json({ message: 'Không tìm thấy' }, { status: 404 });

    await KhachThue.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Xóa thành công' });
  } catch (error) {
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
