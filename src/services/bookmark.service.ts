import { prisma } from '../config/database';
import { ConflictError, NotFoundError } from '../utils/errors';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';
import { getJobAvailabilityStatus, isClosingSoon } from '../utils/deadline';

export class BookmarkService {
  public static async saveJob(userId: string, jobId: string) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true, title: true, status: true },
    });

    if (!job) {
      throw new NotFoundError('Job circular not found');
    }

    const existing = await prisma.savedJob.findUnique({
      where: {
        userId_jobId: { userId, jobId },
      },
    });

    if (existing) {
      throw new ConflictError('Job is already bookmarked');
    }

    const saved = await prisma.savedJob.create({
      data: { userId, jobId },
    });

    return saved;
  }

  public static async removeJob(userId: string, jobId: string) {
    const existing = await prisma.savedJob.findUnique({
      where: {
        userId_jobId: { userId, jobId },
      },
    });

    if (!existing) {
      throw new NotFoundError('Bookmark not found');
    }

    await prisma.savedJob.delete({
      where: {
        userId_jobId: { userId, jobId },
      },
    });

    return { jobId, removed: true };
  }

  public static async getUserSavedJobs(userId: string, query: RawPaginationQuery) {
    const { page, limit, skip } = getPaginationParams(query);

    const [total, savedRecords] = await Promise.all([
      prisma.savedJob.count({ where: { userId } }),
      prisma.savedJob.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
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
      }),
    ]);

    const formatted = savedRecords.map((record) => {
      const job = record.job;
      return {
        savedAt: record.createdAt,
        job: {
          id: job.id,
          title: job.title,
          slug: job.slug,
          organization: job.organization,
          description: job.description,
          salary: job.salary,
          vacancy: job.vacancy,
          publishedAt: job.publishedAt,
          deadline: job.deadline,
          status: job.status,
          availabilityStatus: getJobAvailabilityStatus(job.deadline, job.status),
          isClosingSoon: isClosingSoon(job.deadline),
          categories: job.categories.map((c) => c.category),
          locations: job.locations.map((l) => l.location),
          educationLevels: job.educationLevels.map((e) => e.educationLevel),
        },
      };
    });

    return {
      savedJobs: formatted,
      pagination: formatPagination(total, page, limit),
    };
  }
}
