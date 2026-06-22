import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import ToaNha from '@/models/ToaNha';
import Phong from '@/models/Phong';
import HopDong from '@/models/HopDong';
import { z } from 'zod';
import mongoose from 'mongoose';

const toaNghiEnum = z.enum(['wifi', 'camera', 'baoVe', 'giuXe', 'thangMay', 'sanPhoi', 'nhaVeSinhChung', 'khuBepChung']);

const toaNhaSchema = z.object({
  tenToaNha: z.string().min(1, 'Tên tòa nhà là bắt buộc'),
  diaChi: z.object({
    soNha: z.string().min(1, 'Số nhà là bắt buộc'),
    duong: z.string().min(1, 'Tên đường là bắt buộc'),
    phuong: z.string().min(1, 'Phường/xã là bắt buộc'),
    quan: z.string().min(1, 'Quận/huyện là bắt buộc'),
    thanhPho: z.string().min(1, 'Thành phố là bắt buộc'),
  }),
  moTa: z.string().optional(),
  tienNghiChung: z.array(toaNghiEnum).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session) {
      return NextResponse.json(
        { message: 'Unauthorized' },
        { status: 401 }
      );
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';

    const matchStage: any = {};
    if (search) {
      matchStage.$or = [
        { tenToaNha: { $regex: search, $options: 'i' } },
        { 'diaChi.duong': { $regex: search, $options: 'i' } },
        { 'diaChi.phuong': { $regex: search, $options: 'i' } },
      ];
    }

    // Use MongoDB aggregation pipeline to get stats in single query
    const pipeline = [
      ...(Object.keys(matchStage).length > 0 ? [{ $match: matchStage }] : []),
      { $sort: { ngayTao: -1 } },
      {
        $lookup: {
          from: 'phongs',
          localField: '_id',
          foreignField: 'toaNha',
          as: 'phongList',
        },
      },
      {
        $addFields: {
          tongSoPhong: { $size: '$phongList' },
          phongTrong: {
            $size: {
              $filter: {
                input: '$phongList',
                as: 'phong',
                cond: { $eq: ['$$phong.trangThai', 'trong'] },
              },
            },
          },
          phongDangThue: {
            $size: {
              $filter: {
                input: '$phongList',
                as: 'phong',
                cond: { $eq: ['$$phong.trangThai', 'dangThue'] },
              },
            },
          },
          phongDaDat: {
            $size: {
              $filter: {
                input: '$phongList',
                as: 'phong',
                cond: { $eq: ['$$phong.trangThai', 'daDat'] },
              },
            },
          },
          phongBaoTri: {
            $size: {
              $filter: {
                input: '$phongList',
                as: 'phong',
                cond: { $eq: ['$$phong.trangThai', 'baoTri'] },
              },
            },
          },
        },
      },
      { $project: { phongList: 0 } },
      {
        $lookup: {
          from: 'nguoidungs',
          localField: 'chuSoHuu',
          foreignField: '_id',
          as: 'chuSoHuu',
        },
      },
      {
        $unwind: {
          path: '$chuSoHuu',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          'chuSoHuu.ten': 1,
          'chuSoHuu.email': 1,
          tenToaNha: 1,
          diaChi: 1,
          moTa: 1,
          tienNghiChung: 1,
          anhToaNha: 1,
          tongSoPhong: 1,
          phongTrong: 1,
          phongDangThue: 1,
          phongDaDat: 1,
          phongBaoTri: 1,
          ngayTao: 1,
          ngayCapNhat: 1,
        },
      },
    ];

    // Get total count
    const countResult = await ToaNha.aggregate([
      ...(Object.keys(matchStage).length > 0 ? [{ $match: matchStage }] : []),
      { $count: 'total' },
    ]);

    const total = countResult.length > 0 ? countResult[0].total : 0;

    // Get paginated results
    const toaNhaWithStats = await ToaNha.aggregate([
      ...pipeline,
      { $skip: (page - 1) * limit },
      { $limit: limit },
    ]);

    return NextResponse.json({
      success: true,
      data: toaNhaWithStats,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });

  } catch (error) {
    console.error('Error fetching toa nha:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session) {
      return NextResponse.json(
        { message: 'Unauthorized' },
        { status: 401 }
      );
    }

    if (session.user.role === 'nhanVien') {
      return NextResponse.json(
        { message: 'Bạn không có quyền tạo tòa nhà' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = toaNhaSchema.parse(body);

    await dbConnect();

    const chuSoHuuId = new mongoose.Types.ObjectId(session.user.id);

    const newToaNha = new ToaNha({
      ...validatedData,
      chuSoHuu: chuSoHuuId,
      tienNghiChung: validatedData.tienNghiChung || [],
    });

    await newToaNha.save();

    return NextResponse.json({
      success: true,
      data: newToaNha,
      message: 'Tòa nhà đã được tạo thành công',
    }, { status: 201 });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { message: error.issues[0].message },
        { status: 400 }
      );
    }

    console.error('Error creating toa nha:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}
