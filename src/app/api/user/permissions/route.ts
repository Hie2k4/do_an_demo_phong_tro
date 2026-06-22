import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

// Permission matrix theo role
export const PERMISSIONS = {
  admin: {
    // Full access to everything
    toaNha: ['read', 'create', 'update', 'delete'],
    phong: ['read', 'create', 'update', 'delete'],
    khachThue: ['read', 'create', 'update', 'delete'],
    hopDong: ['read', 'create', 'update', 'delete'],
    hoaDon: ['read', 'create', 'update', 'delete'],
    thanhToan: ['read', 'create', 'update', 'delete'],
    suCo: ['read', 'create', 'update', 'delete'],
    thongBao: ['read', 'create', 'update', 'delete'],
    chiSoDienNuoc: ['read', 'create', 'update', 'delete'],
    nguoiDung: ['read', 'create', 'update', 'delete'],
    baoCao: ['read'],
  },
  chuNha: {
    toaNha: ['read', 'create', 'update', 'delete'],
    phong: ['read', 'create', 'update', 'delete'],
    khachThue: ['read', 'create', 'update', 'delete'],
    hopDong: ['read', 'create', 'update', 'delete'],
    hoaDon: ['read', 'create', 'update', 'delete'],
    thanhToan: ['read', 'create', 'update', 'delete'],
    suCo: ['read', 'create', 'update', 'delete'],
    thongBao: ['read', 'create', 'update', 'delete'],
    chiSoDienNuoc: ['read', 'create', 'update', 'delete'],
    nguoiDung: [],
    baoCao: ['read'],
  },
  nhanVien: {
    toaNha: ['read'],
    phong: ['read', 'update'],
    khachThue: ['read', 'create', 'update'],
    hopDong: ['read', 'create'],
    hoaDon: ['read', 'create', 'update'],
    thanhToan: ['read', 'create'],
    suCo: ['read', 'create', 'update'],
    thongBao: ['read'],
    chiSoDienNuoc: ['read', 'create', 'update'],
    nguoiDung: [],
    baoCao: [],
  },
};

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const role = session.user.role as keyof typeof PERMISSIONS;
    const permissions = PERMISSIONS[role] || PERMISSIONS.nhanVien;

    return NextResponse.json({
      success: true,
      data: {
        role,
        permissions,
        isAdmin: role === 'admin',
        isChuNha: role === 'chuNha',
        isNhanVien: role === 'nhanVien',
      },
    });
  } catch (error) {
    console.error('Error fetching permissions:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
