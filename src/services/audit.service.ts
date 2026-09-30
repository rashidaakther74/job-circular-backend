import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';

export class AuditService {
  public static async log(params: {
    userId?: string | null;
    action: string;
    entity: string;
    entityId?: string | null;
    metadata?: Prisma.InputJsonValue;
  }): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          userId: params.userId,
          action: params.action,
          entity: params.entity,
          entityId: params.entityId,
          metadata: params.metadata || Prisma.JsonNull,
        },
      });
    } catch (error) {
      // Non-blocking error for audit logging
      console.error('⚠️ Failed to write audit log:', error);
    }
  }
}
