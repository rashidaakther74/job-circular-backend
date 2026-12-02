import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';
import { getJobAvailabilityStatus, isClosingSoon } from '../utils/deadline';
import { sanitizeKeyword } from '../validations/preference.schema';

function cleanText(value: string): string {
  return value.replace(/<[^>]*>/g, "").trim();
}

export interface PersonalizedJobsQuery extends RawPaginationQuery {
  search?: string;
}

export class PreferenceService {
  /**
   * Get all preferences (categories and keywords) configured by the user
   */
  public static async getUserPreferences(userId: string) {
    const [userCategories, userKeywords] = await Promise.all([
      prisma.userJobCategory.findMany({
        where: { userId },
        include: { category: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.userKeyword.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    return {
      categories: userCategories.map((uc) => uc.category),
      categoryIds: userCategories.map((uc) => uc.categoryId),
      keywords: userKeywords.map((uk) => uk.keyword),
    };
  }

  /**
   * Bulk update categories and keywords atomically in a transaction
   */
  public static async updateUserPreferences(
    userId: string,
    input: { categoryIds?: string[]; keywords?: string[] }
  ) {
    await prisma.$transaction(async (tx) => {
      // 1. Update preferred categories if provided
      if (input.categoryIds !== undefined) {
        const uniqueCategoryIds = Array.from(new Set(input.categoryIds));

        if (uniqueCategoryIds.length > 0) {
          const existingCategories = await tx.category.findMany({
            where: { id: { in: uniqueCategoryIds } },
            select: { id: true },
          });
          const existingSet = new Set(existingCategories.map((c) => c.id));
          const missing = uniqueCategoryIds.filter((id) => !existingSet.has(id));
          if (missing.length > 0) {
            throw new BadRequestError('One or more selected categories do not exist');
          }
        }

        await tx.userJobCategory.deleteMany({
          where: { userId },
        });

        if (uniqueCategoryIds.length > 0) {
          await tx.userJobCategory.createMany({
            data: uniqueCategoryIds.map((categoryId) => ({
              userId,
              categoryId,
            })),
          });
        }
      }

      // 2. Update preferred keywords if provided
      if (input.keywords !== undefined) {
        // Defensive deduplication case-insensitively
        const seen = new Set<string>();
        const uniqueKeywords: string[] = [];
        for (const raw of input.keywords) {
          const cleanHtml = cleanText(raw);
          const lower = cleanHtml.toLowerCase();
          if (!seen.has(lower) && cleanHtml.length >= 2) {
            seen.add(lower);
            uniqueKeywords.push(cleanHtml);
          }
        }

        await tx.userKeyword.deleteMany({
          where: { userId },
        });

        if (uniqueKeywords.length > 0) {
          await tx.userKeyword.createMany({
            data: uniqueKeywords.map((keyword) => ({
              userId,
              keyword,
            })),
          });
        }
      }
    });

    return this.getUserPreferences(userId);
  }

  /**
   * Add a single category to user's preferences
   */
  public static async addCategory(userId: string, categoryId: string) {
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    const existing = await prisma.userJobCategory.findUnique({
      where: {
        userId_categoryId: { userId, categoryId },
      },
    });

    if (existing) {
      throw new ConflictError('Category is already in your preferences');
    }

    const currentCount = await prisma.userJobCategory.count({ where: { userId } });
    if (currentCount >= 30) {
      throw new BadRequestError('Cannot select more than 30 categories');
    }

    await prisma.userJobCategory.create({
      data: { userId, categoryId },
    });

    return { category };
  }

  /**
   * Remove a single category from user's preferences
   */
  public static async removeCategory(userId: string, categoryId: string) {
    const existing = await prisma.userJobCategory.findUnique({
      where: {
        userId_categoryId: { userId, categoryId },
      },
    });

    if (!existing) {
      throw new NotFoundError('Category preference not found');
    }

    await prisma.userJobCategory.delete({
      where: {
        userId_categoryId: { userId, categoryId },
      },
    });

    return { categoryId, removed: true };
  }

  /**
   * Add a single keyword to user's preferences
   */
  public static async addKeyword(userId: string, rawKeyword: string) {
    const keyword = sanitizeKeyword(rawKeyword);

    const existing = await prisma.userKeyword.findFirst({
      where: {
        userId,
        keyword: { equals: keyword, mode: 'insensitive' },
      },
    });

    if (existing) {
      throw new ConflictError('Keyword is already in your preferences');
    }

    const currentCount = await prisma.userKeyword.count({ where: { userId } });
    if (currentCount >= 50) {
      throw new BadRequestError('Cannot save more than 50 keywords');
    }

    const created = await prisma.userKeyword.create({
      data: { userId, keyword },
    });

    return { keyword: created.keyword };
  }

  /**
   * Remove a single keyword from user's preferences
   */
  public static async removeKeyword(userId: string, rawKeyword: string) {
    const keyword = sanitizeKeyword(rawKeyword);

    const existing = await prisma.userKeyword.findFirst({
      where: {
        userId,
        keyword: { equals: keyword, mode: 'insensitive' },
      },
    });

    if (!existing) {
      throw new NotFoundError('Keyword preference not found');
    }

    await prisma.userKeyword.delete({
      where: { id: existing.id },
    });

    return { keyword: existing.keyword, removed: true };
  }

  /**
   * Retrieve personalized job circulars matching user's preferred categories & keywords
   */
  public static async getPersonalizedJobs(userId: string, query: PersonalizedJobsQuery) {
    const [userCategories, userKeywords] = await Promise.all([
      prisma.userJobCategory.findMany({
        where: { userId },
        select: { categoryId: true },
      }),
      prisma.userKeyword.findMany({
        where: { userId },
        select: { keyword: true },
      }),
    ]);

    const categoryIds = userCategories.map((c) => c.categoryId);
    const keywords = userKeywords
      .map((k) => k.keyword.trim())
      .filter((k) => k.length > 0);

    const hasPreferences = categoryIds.length > 0 || keywords.length > 0;

    const andConditions: Prisma.JobWhereInput[] = [{ status: 'PUBLISHED' }];

    if (hasPreferences) {
      const orConditions: Prisma.JobWhereInput[] = [];

      if (categoryIds.length > 0) {
        orConditions.push({
          categories: {
            some: {
              categoryId: { in: categoryIds },
            },
          },
        });
      }

      for (const kw of keywords) {
        orConditions.push(
          { title: { contains: kw, mode: 'insensitive' } },
          { description: { contains: kw, mode: 'insensitive' } },
          { requirements: { contains: kw, mode: 'insensitive' } },
          { responsibilities: { contains: kw, mode: 'insensitive' } }
        );
      }

      andConditions.push({ OR: orConditions });
    }

    if (query.search?.trim()) {
      const s = query.search.trim();
      andConditions.push({
        OR: [
          { title: { contains: s, mode: 'insensitive' } },
          { description: { contains: s, mode: 'insensitive' } },
          { requirements: { contains: s, mode: 'insensitive' } },
          { responsibilities: { contains: s, mode: 'insensitive' } },
          { organization: { name: { contains: s, mode: 'insensitive' } } },
        ],
      });
    }

    const where: Prisma.JobWhereInput = { AND: andConditions };

    const { page, limit, skip } = getPaginationParams(query);

    const [total, jobs, userSavedJobs] = await Promise.all([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: [
          { featured: 'desc' },
          { publishedAt: 'desc' },
          { createdAt: 'desc' },
        ],
        include: {
          organization: true,
          categories: { include: { category: true } },
          educationLevels: { include: { educationLevel: true } },
          locations: { include: { location: true } },
          attachments: true,
          _count: {
            select: {
              savedBy: true,
              views: true,
            },
          },
        },
      }),
      prisma.savedJob.findMany({
        where: { userId },
        select: { jobId: true },
      }),
    ]);

    const savedJobIdSet = new Set(userSavedJobs.map((sj) => sj.jobId));

    const formattedJobs = jobs.map((job) => ({
      id: job.id,
      title: job.title,
      slug: job.slug,
      organization: job.organization,
      description: job.description,
      responsibilities: job.responsibilities,
      requirements: job.requirements,
      eligibility: job.eligibility,
      applicationProcess: job.applicationProcess,
      vacancy: job.vacancy,
      salary: job.salary,
      experience: job.experience,
      ageLimit: job.ageLimit,
      gender: job.gender,
      applicationFee: job.applicationFee,
      publishedAt: job.publishedAt,
      applicationStart: job.applicationStart,
      deadline: job.deadline,
      officialUrl: job.officialUrl,
      applicationUrl: job.applicationUrl,
      status: job.status,
      featured: job.featured,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      availabilityStatus: getJobAvailabilityStatus(job.deadline, job.status),
      isClosingSoon: isClosingSoon(job.deadline),
      isSaved: savedJobIdSet.has(job.id),
      categories: job.categories.map((c) => c.category),
      educationLevels: job.educationLevels.map((e) => e.educationLevel),
      locations: job.locations.map((l) => l.location),
      attachments: job.attachments,
      stats: {
        savedCount: job._count?.savedBy || 0,
        viewsCount: job._count?.views || 0,
      },
    }));

    return {
      jobs: formattedJobs,
      hasPreferences,
      pagination: formatPagination(total, page, limit),
    };
  }
}