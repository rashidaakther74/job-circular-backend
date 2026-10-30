import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { NotFoundError } from '../utils/errors';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';
import { getJobAvailabilityStatus, isClosingSoon } from '../utils/deadline';

export interface SavedJobsQueryFilters extends RawPaginationQuery {
  search?: string;
  status?: 'OPEN' | 'CLOSING_SOON' | 'EXPIRED' | 'ALL';
}

export class BookmarkService {
  /**
   * Idempotently saves a job to user bookmarks.
   * If already saved, gracefully returns the existing bookmark without throwing 409 Conflict.
   */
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
      return {
        userId: existing.userId,
        jobId: existing.jobId,
        createdAt: existing.createdAt,
        isBookmarked: true,
        alreadySaved: true,
      };
    }

    const saved = await prisma.savedJob.create({
      data: { userId, jobId },
    });

    return {
      userId: saved.userId,
      jobId: saved.jobId,
      createdAt: saved.createdAt,
      isBookmarked: true,
      alreadySaved: false,
    };
  }

  /**
   * Idempotently removes a job from user bookmarks.
   * If not saved or already removed, gracefully returns success without throwing 404 Not Found.
   */
  public static async removeJob(userId: string, jobId: string) {
    const existing = await prisma.savedJob.findUnique({
      where: {
        userId_jobId: { userId, jobId },
      },
    });

    if (!existing) {
      return {
        jobId,
        removed: true,
        isBookmarked: false,
        alreadyRemoved: true,
      };
    }

    await prisma.savedJob.delete({
      where: {
        userId_jobId: { userId, jobId },
      },
    });

    return {
      jobId,
      removed: true,
      isBookmarked: false,
      alreadyRemoved: false,
    };
  }

  /**
   * Atomically toggles bookmark state in a database transaction.
   * Eliminates race conditions and simplifies frontend bookmark handlers.
   */
  public static async toggleBookmark(userId: string, jobId: string) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true, title: true, status: true },
    });

    if (!job) {
      throw new NotFoundError('Job circular not found');
    }

    return await prisma.$transaction(async (tx) => {
      const existing = await tx.savedJob.findUnique({
        where: {
          userId_jobId: { userId, jobId },
        },
      });

      if (existing) {
        await tx.savedJob.delete({
          where: {
            userId_jobId: { userId, jobId },
          },
        });
        return {
          jobId,
          isBookmarked: false,
          action: 'REMOVED' as const,
        };
      } else {
        const saved = await tx.savedJob.create({
          data: { userId, jobId },
        });
        return {
          jobId,
          isBookmarked: true,
          savedAt: saved.createdAt,
          action: 'SAVED' as const,
        };
      }
    });
  }

  /**
   * Directly retrieves bookmark status for a specific job and user.
   */
  public static async getBookmarkStatus(userId: string, jobId: string) {
    const saved = await prisma.savedJob.findUnique({
      where: {
        userId_jobId: { userId, jobId },
      },
    });

    return {
      jobId,
      isBookmarked: !!saved,
      savedAt: saved ? saved.createdAt : null,
    };
  }

  /**
   * Retrieves paginated saved jobs for user with search and application tracker cross-referencing.
   */
  public static async getUserSavedJobs(userId: string, query: SavedJobsQueryFilters) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: Prisma.SavedJobWhereInput = {
      userId,
    };

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      where.job = {
        OR: [
          { title: { contains: term, mode: 'insensitive' } },
          { organization: { name: { contains: term, mode: 'insensitive' } } },
        ],
      };
    }

    const [total, savedRecords] = await Promise.all([
      prisma.savedJob.count({ where }),
      prisma.savedJob.findMany({
        where,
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

    // Cross-reference with ApplicationTracker to find if candidate applied
    const jobIds = savedRecords.map((r) => r.jobId);
    const applications = jobIds.length > 0
      ? await prisma.applicationTracker.findMany({
          where: {
            userId,
            jobId: { in: jobIds },
          },
          select: {
            jobId: true,
            status: true,
          },
        })
      : [];

    const appMap = new Map(applications.map((a) => [a.jobId, a.status]));

    let formatted = savedRecords.map((record) => {
      const job = record.job;
      const applicationStatus = appMap.get(job.id) || null;
      const availabilityStatus = getJobAvailabilityStatus(job.deadline, job.status);

      return {
        savedAt: record.createdAt,
        isApplied: !!applicationStatus,
        applicationStatus,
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
          availabilityStatus,
          isClosingSoon: isClosingSoon(job.deadline),
          categories: job.categories.map((c) => c.category),
          locations: job.locations.map((l) => l.location),
          educationLevels: job.educationLevels.map((e) => e.educationLevel),
        },
      };
    });

    // Optional status filtering in-memory if requested (OPEN, CLOSING_SOON, EXPIRED)
    if (query.status && query.status !== 'ALL') {
      formatted = formatted.filter((item) => item.job.availabilityStatus === query.status);
    }

    return {
      savedJobs: formatted,
      pagination: formatPagination(total, page, limit),
    };
  }
}
