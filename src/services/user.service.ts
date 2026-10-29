import { Role, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/database';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';
import { AuditService } from './audit.service';
import { UserRole } from '../types';

export class UserService {
  public static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        image: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundError('User profile not found');
    }

    return user;
  }

  public static async updateProfile(
    userId: string,
    data: { name?: string; image?: string | null }
  ) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.name && { name: data.name.trim() }),
        ...(data.image !== undefined && { image: data.image }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        image: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return user;
  }

  public static async updatePassword(
    userId: string,
    data: { oldPassword: string; newPassword: string }
  ) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    const isMatch = await bcrypt.compare(data.oldPassword, user.passwordHash);
    if (!isMatch) {
      throw new BadRequestError('Current password is incorrect');
    }

    const isSamePassword = await bcrypt.compare(data.newPassword, user.passwordHash);
    if (isSamePassword) {
      throw new BadRequestError('New password cannot be the same as your current password');
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(data.newPassword, salt);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          resetOtp: null,
          resetOtpExpiry: null,
          otpFailedAttempts: 0,
        },
      }),
      prisma.refreshToken.updateMany({
        where: { userId },
        data: { revoked: true },
      }),
    ]);

    await AuditService.log({
      userId,
      action: 'USER_PASSWORD_CHANGED',
      entity: 'User',
      entityId: userId,
    });

    return { success: true, message: 'Password updated successfully' };
  }

  public static async getAllUsers(
    query: RawPaginationQuery & { search?: string; role?: Role; isActive?: boolean }
  ) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.UserWhereInput = {};

    if (query.role) {
      where.role = query.role;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { email: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          image: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              savedJobs: true,
              applications: true,
            },
          },
        },
      }),
    ]);

    return {
      users,
      pagination: formatPagination(total, page, limit),
    };
  }

  public static async getUserById(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        image: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            savedJobs: true,
            applications: true,
            createdJobs: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    return user;
  }

  public static async updateUserRole(
    targetUserId: string,
    newRole: UserRole,
    adminUserId: string
  ) {
    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!targetUser) {
      throw new NotFoundError('Target user not found');
    }

    // Safety guard: If self-demoting from ADMIN, ensure at least one other active ADMIN remains
    if (targetUser.role === 'ADMIN' && newRole !== 'ADMIN') {
      const adminCount = await prisma.user.count({
        where: { role: 'ADMIN', isActive: true },
      });

      if (adminCount <= 1) {
        throw new BadRequestError(
          'Action denied: Cannot remove the last active System Administrator from the platform.'
        );
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: targetUserId },
      data: { role: newRole as Role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'USER_ROLE_CHANGED',
      entity: 'User',
      entityId: targetUserId,
      metadata: { previousRole: targetUser.role, newRole },
    });

    return updatedUser;
  }

  public static async updateUserStatus(
    targetUserId: string,
    isActive: boolean,
    adminUserId: string
  ) {
    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!targetUser) {
      throw new NotFoundError('Target user not found');
    }

    // Prevent deactivating last active admin
    if (targetUser.role === 'ADMIN' && !isActive) {
      const activeAdminCount = await prisma.user.count({
        where: { role: 'ADMIN', isActive: true },
      });

      if (activeAdminCount <= 1) {
        throw new BadRequestError('Cannot deactivate the last active System Administrator.');
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: targetUserId },
      data: { isActive },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    if (!isActive) {
      await prisma.refreshToken.updateMany({
        where: { userId: targetUserId },
        data: { revoked: true },
      });
    }

    await AuditService.log({
      userId: adminUserId,
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entity: 'User',
      entityId: targetUserId,
      metadata: { previousStatus: targetUser.isActive, newStatus: isActive },
    });

    return updatedUser;
  }

  public static async deleteUser(targetUserId: string, adminUserId: string) {
    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundError('User not found');
    }

    if (targetUser.role === 'ADMIN') {
      const activeAdminCount = await prisma.user.count({
        where: { role: 'ADMIN', isActive: true },
      });

      if (activeAdminCount <= 1) {
        throw new BadRequestError('Action denied: Cannot delete the last active System Administrator.');
      }
    }

    await prisma.$transaction(async (tx) => {
      const client = tx as any;

     
      if (client.refreshToken) {
        await client.refreshToken.deleteMany({ where: { userId: targetUserId } });
      }

      await tx.user.delete({
        where: { id: targetUserId },
      });
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'USER_DELETED',
      entity: 'User',
      entityId: targetUserId,
      metadata: { deletedUserEmail: targetUser.email, deletedUserName: targetUser.name },
    });

    return { id: targetUserId, email: targetUser.email };
  }
}