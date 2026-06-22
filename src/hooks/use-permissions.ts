'use client';

import { useSession } from 'next-auth/react';

export type Resource = 
  | 'toaNha' | 'phong' | 'khachThue' | 'hopDong' 
  | 'hoaDon' | 'thanhToan' | 'suCo' | 'thongBao' 
  | 'chiSoDienNuoc' | 'nguoiDung' | 'baoCao';

export type Action = 'read' | 'create' | 'update' | 'delete';

const PERMISSIONS: Record<string, Record<Resource, Action[]>> = {
  admin: {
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

export function usePermissions() {
  const { data: session } = useSession();
  const role = (session?.user?.role || 'nhanVien') as string;
  const permissions = PERMISSIONS[role] || PERMISSIONS.nhanVien;

  const can = (action: Action, resource: Resource): boolean => {
    const resourcePerms = permissions[resource];
    if (!resourcePerms) return false;
    return resourcePerms.includes(action);
  };

  const canRead = (resource: Resource) => can('read', resource);
  const canCreate = (resource: Resource) => can('create', resource);
  const canUpdate = (resource: Resource) => can('update', resource);
  const canDelete = (resource: Resource) => can('delete', resource);

  return {
    role,
    can,
    canRead,
    canCreate,
    canUpdate,
    canDelete,
    isAdmin: role === 'admin',
    isChuNha: role === 'chuNha',
    isNhanVien: role === 'nhanVien',
  };
}
