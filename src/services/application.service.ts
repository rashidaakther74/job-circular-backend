import { ApplicationStatus } from '@prisma/client';
import { prisma } from '../config/database';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';
import { encryptCredential, decryptCredential } from '../utils/crypto';

export interface CreateApplicationInput {
  jobId: string;
  status?: ApplicationStatus;
  applicationUsername?: string | null;
  applicationPassword?: string | null;
  rollNumber?: string | null;
  admitCardUrl?: string | null;
  paymentTrxId?: string | null;
  notes?: string | null;
  examDate?: string | null;
}

export interface UpdateApplicationInput {
  status?: ApplicationStatus;
  applicationUsername?: string | null;
  applicationPassword?: string | null;
  rollNumber?: string | null;
  admitCardUrl?: string | null;
  paymentTrxId?: string | null;
  notes?: string | null;
  examDate?: string | null;
}

const applicationJobInclude = {
  include: {
    organization: true,
    categories: { include: { category: true } },
    locations: { include: { location: true } },
    educationLevels: { include: { educationLevel: true } },
  },
};

export class ApplicationService {
  /**
   * Helper to format an application tracking record with decrypted portal credentials
   */
  private static formatApplication(app: any) {
    return {
      id: app.id,
      status: app.status,
      applicationUsername: app.applicationUsername || null,
      applicationPassword: decryptCredential(app.applicationPassword),
      rollNumber: app.rollNumber || null,
      admitCardUrl: app.admitCardUrl || null,
      paymentTrxId: app.paymentTrxId || null,
      notes: app.notes,
      examDate: app.examDate,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
      job: app.job
        ? {
            id: app.job.id,
            title: app.job.title,
            slug: app.job.slug,
            organization: app.job.organization,
            deadline: app.job.deadline,
            officialUrl: app.job.officialUrl,
            applicationUrl: app.job.applicationUrl,
            description: app.job.description,
            categories: app.job.categories?.map((c: any) => c.category) || [],
            locations: app.job.locations?.map((l: any) => l.location) || [],
            educationLevels: app.job.educationLevels?.map((e: any) => e.educationLevel) || [],
          }
        : undefined,
    };
  }

  public static async getUserApplications(userId: string, query: RawPaginationQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const [total, applications] = await Promise.all([
      prisma.applicationTracker.count({ where: { userId } }),
      prisma.applicationTracker.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          job: applicationJobInclude,
        },
      }),
    ]);

    const formatted = applications.map((app) => this.formatApplication(app));

    return {
      applications: formatted,
      pagination: formatPagination(total, page, limit),
    };
  }

  public static async getApplicationById(id: string, userId: string) {
    const app = await prisma.applicationTracker.findUnique({
      where: { id },
      include: {
        job: applicationJobInclude,
      },
    });

    if (!app) {
      throw new NotFoundError('Application tracking record not found');
    }

    if (app.userId !== userId) {
      throw new ForbiddenError('You do not have permission to view this application record');
    }

    return this.formatApplication(app);
  }

  public static async createApplication(userId: string, input: CreateApplicationInput) {
    const job = await prisma.job.findUnique({
      where: { id: input.jobId },
      select: { id: true },
    });

    if (!job) {
      throw new NotFoundError('Job circular not found');
    }

    const existing = await prisma.applicationTracker.findUnique({
      where: {
        userId_jobId: { userId, jobId: input.jobId },
      },
    });

    if (existing) {
      throw new ConflictError(
        'You are already tracking this job application. Use update endpoint to modify status.'
      );
    }

    const applicationPassword = input.applicationPassword
      ? encryptCredential(input.applicationPassword.trim())
      : null;

    const application = await prisma.applicationTracker.create({
      data: {
        userId,
        jobId: input.jobId,
        status: input.status || 'SAVED',
        applicationUsername: input.applicationUsername ? input.applicationUsername.trim() : null,
        applicationPassword,
        rollNumber: input.rollNumber ? input.rollNumber.trim() : null,
        admitCardUrl: input.admitCardUrl ? input.admitCardUrl.trim() : null,
        paymentTrxId: input.paymentTrxId ? input.paymentTrxId.trim() : null,
        notes: input.notes?.trim() || null,
        examDate: input.examDate ? new Date(input.examDate) : null,
      },
      include: {
        job: applicationJobInclude,
      },
    });

    return this.formatApplication(application);
  }

  public static async updateApplication(
    id: string,
    userId: string,
    input: UpdateApplicationInput
  ) {
    const app = await prisma.applicationTracker.findUnique({ where: { id } });

    if (!app) {
      throw new NotFoundError('Application record not found');
    }

    if (app.userId !== userId) {
      throw new ForbiddenError('You do not have permission to update this application record');
    }

    let encryptedPasswordUpdate: string | null | undefined = undefined;
    if (input.applicationPassword !== undefined) {
      encryptedPasswordUpdate = input.applicationPassword
        ? encryptCredential(input.applicationPassword.trim())
        : null;
    }

    const updated = await prisma.applicationTracker.update({
      where: { id },
      data: {
        ...(input.status && { status: input.status }),
        ...(input.applicationUsername !== undefined && {
          applicationUsername: input.applicationUsername ? input.applicationUsername.trim() : null,
        }),
        ...(encryptedPasswordUpdate !== undefined && {
          applicationPassword: encryptedPasswordUpdate,
        }),
        ...(input.rollNumber !== undefined && {
          rollNumber: input.rollNumber ? input.rollNumber.trim() : null,
        }),
        ...(input.admitCardUrl !== undefined && {
          admitCardUrl: input.admitCardUrl ? input.admitCardUrl.trim() : null,
        }),
        ...(input.paymentTrxId !== undefined && {
          paymentTrxId: input.paymentTrxId ? input.paymentTrxId.trim() : null,
        }),
        ...(input.notes !== undefined && {
          notes: input.notes ? input.notes.trim() : null,
        }),
        ...(input.examDate !== undefined && {
          examDate: input.examDate ? new Date(input.examDate) : null,
        }),
      },
      include: {
        job: applicationJobInclude,
      },
    });

    return this.formatApplication(updated);
  }

  public static async deleteApplication(id: string, userId: string) {
    const app = await prisma.applicationTracker.findUnique({ where: { id } });

    if (!app) {
      throw new NotFoundError('Application record not found');
    }

    if (app.userId !== userId) {
      throw new ForbiddenError('You do not have permission to delete this application record');
    }

    await prisma.applicationTracker.delete({ where: { id } });

    return { id, deleted: true };
  }
}
