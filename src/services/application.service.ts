import { ApplicationStatus } from '@prisma/client';
import { prisma } from '../config/database';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';

export interface CreateApplicationInput {
  jobId: string;
  status?: ApplicationStatus;
  notes?: string | null;
  examDate?: string | null;
}

export interface UpdateApplicationInput {
  status?: ApplicationStatus;
  notes?: string | null;
  examDate?: string | null;
}

export class ApplicationService {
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
          job: {
            include: {
              organization: true,
              categories: { include: { category: true } },
              locations: { include: { location: true } },
            },
          },
        },
      }),
    ]);

    const formatted = applications.map((app) => ({
      id: app.id,
      status: app.status,
      notes: app.notes,
      examDate: app.examDate,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
      job: {
        id: app.job.id,
        title: app.job.title,
        slug: app.job.slug,
        organization: app.job.organization,
        deadline: app.job.deadline,
        officialUrl: app.job.officialUrl,
        applicationUrl: app.job.applicationUrl,
        categories: app.job.categories.map((c) => c.category),
        locations: app.job.locations.map((l) => l.location),
      },
    }));

    return {
      applications: formatted,
      pagination: formatPagination(total, page, limit),
    };
  }

  public static async getApplicationById(id: string, userId: string) {
    const app = await prisma.applicationTracker.findUnique({
      where: { id },
      include: {
        job: {
          include: {
            organization: true,
            categories: { include: { category: true } },
            locations: { include: { location: true } },
            educationLevels: { include: { educationLevel: true } },
          },
        },
      },
    });

    if (!app) {
      throw new NotFoundError('Application tracking record not found');
    }

    if (app.userId !== userId) {
      throw new ForbiddenError('You do not have permission to view this application record');
    }

    return {
      id: app.id,
      status: app.status,
      notes: app.notes,
      examDate: app.examDate,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
      job: {
        id: app.job.id,
        title: app.job.title,
        slug: app.job.slug,
        organization: app.job.organization,
        description: app.job.description,
        deadline: app.job.deadline,
        applicationUrl: app.job.applicationUrl,
        categories: app.job.categories.map((c) => c.category),
        locations: app.job.locations.map((l) => l.location),
        educationLevels: app.job.educationLevels.map((e) => e.educationLevel),
      },
    };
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

    const application = await prisma.applicationTracker.create({
      data: {
        userId,
        jobId: input.jobId,
        status: input.status || 'SAVED',
        notes: input.notes?.trim() || null,
        examDate: input.examDate ? new Date(input.examDate) : null,
      },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            slug: true,
            organization: true,
          },
        },
      },
    });

    return application;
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

    const updated = await prisma.applicationTracker.update({
      where: { id },
      data: {
        ...(input.status && { status: input.status }),
        ...(input.notes !== undefined && {
          notes: input.notes ? input.notes.trim() : null,
        }),
        ...(input.examDate !== undefined && {
          examDate: input.examDate ? new Date(input.examDate) : null,
        }),
      },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            slug: true,
            organization: true,
          },
        },
      },
    });

    return updated;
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
