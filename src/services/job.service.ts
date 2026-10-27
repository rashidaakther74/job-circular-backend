import { Prisma, JobStatus } from '@prisma/client';
import { prisma } from '../config/database';
import { BadRequestError, NotFoundError, ValidationError } from '../utils/errors';
import { createUniqueSlug } from '../utils/slug';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';
import { getJobAvailabilityStatus, isClosingSoon } from '../utils/deadline';
import { hashIpAddress } from '../utils/url';
import { AuditService } from './audit.service';
import { JobMatchService } from './job-match.service';
import { AttachmentTypeValue } from '../types';

export interface CreateJobInput {
  title: string;
  slug?: string;
  organizationId: string;
  description: string;
  responsibilities?: string | null;
  requirements?: string | null;
  eligibility?: string | null;
  applicationProcess?: string | null;
  vacancy?: number | null;
  salary?: string | null;
  experience?: string | null;
  ageLimit?: string | null;
  gender?: string | null;
  applicationFee?: string | null;
  publishedAt?: string | null;
  applicationStart?: string | null;
  deadline: string;
  officialUrl?: string | null;
  applicationUrl?: string | null;
  status?: JobStatus;
  featured?: boolean;
  categoryIds: string[];
  educationLevelIds: string[];
  locationIds: string[];
}

export interface UpdateJobInput {
  title?: string;
  slug?: string;
  organizationId?: string;
  description?: string;
  responsibilities?: string | null;
  requirements?: string | null;
  eligibility?: string | null;
  applicationProcess?: string | null;
  vacancy?: number | null;
  salary?: string | null;
  experience?: string | null;
  ageLimit?: string | null;
  gender?: string | null;
  applicationFee?: string | null;
  publishedAt?: string | null;
  applicationStart?: string | null;
  deadline?: string;
  officialUrl?: string | null;
  applicationUrl?: string | null;
  status?: JobStatus;
  featured?: boolean;
  categoryIds?: string[];
  educationLevelIds?: string[];
  locationIds?: string[];
}

export interface JobQueryFilters extends RawPaginationQuery {
  search?: string;
  category?: string;
  categories?: string[];
  education?: string;
  location?: string;
  experience?: string;
  organization?: string;
  status?: JobStatus;
  featured?: boolean;
  sort?: 'newest' | 'oldest' | 'deadline' | 'salary';
}

const jobIncludes = {
  organization: true,
  categories: {
    include: {
      category: true,
    },
  },
  educationLevels: {
    include: {
      educationLevel: true,
    },
  },
  locations: {
    include: {
      location: true,
    },
  },
  attachments: true,
  _count: {
    select: {
      savedBy: true,
      views: true,
    },
  },
};

export class JobService {
  /**
   * Helper to format raw database job record into clean API structure with dynamic fields
   */
  private static formatJob(
    job: Prisma.JobGetPayload<{ include: typeof jobIncludes }> & {
      categories?: { category: unknown }[];
      educationLevels?: { educationLevel: unknown }[];
      locations?: { location: unknown }[];
      attachments?: unknown[];
    },
    userSavedJobIds?: Set<string>
  ) {
    const availabilityStatus = getJobAvailabilityStatus(job.deadline, job.status);
    const closingSoon = isClosingSoon(job.deadline);

    return {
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
      availabilityStatus,
      isClosingSoon: closingSoon,
      isSaved: userSavedJobIds ? userSavedJobIds.has(job.id) : false,
      categories: job.categories?.map((c) => (c as { category: unknown }).category) || [],
      educationLevels:
        job.educationLevels?.map((e) => (e as { educationLevel: unknown }).educationLevel) || [],
      locations: job.locations?.map((l) => (l as { location: unknown }).location) || [],
      attachments: job.attachments || [],
      stats: {
        savedCount: job._count?.savedBy || 0,
        viewsCount: job._count?.views || 0,
      },
    };
  }

  public static async getPublicJobs(query: JobQueryFilters, currentUserId?: string) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: Prisma.JobWhereInput = {
      status: 'PUBLISHED',
    };

    if (query.featured !== undefined) {
      where.featured = query.featured;
    }

    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { title: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
        { requirements: { contains: s, mode: 'insensitive' } },
        { responsibilities: { contains: s, mode: 'insensitive' } },
        { organization: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }

    // Filter by single category slug or array of category slugs
    if (query.category) {
      where.categories = {
        some: {
          category: {
            slug: query.category,
          },
        },
      };
    } else if (query.categories && query.categories.length > 0) {
      where.categories = {
        some: {
          category: {
            slug: { in: query.categories },
          },
        },
      };
    }

    if (query.education) {
      where.educationLevels = {
        some: {
          educationLevel: {
            slug: query.education,
          },
        },
      };
    }

    if (query.location) {
      where.locations = {
        some: {
          location: {
            slug: query.location,
          },
        },
      };
    }

    if (query.organization) {
      where.organization = {
        slug: query.organization,
      };
    }

    if (query.experience) {
      where.experience = {
        contains: query.experience,
        mode: 'insensitive',
      };
    }

    // Sort mapping whitelist
    let orderBy: Prisma.JobOrderByWithRelationInput[] = [{ featured: 'desc' }];
    switch (query.sort) {
      case 'oldest':
        orderBy.push({ createdAt: 'asc' });
        break;
      case 'deadline':
        orderBy.push({ deadline: 'asc' });
        break;
      case 'salary':
        orderBy.push({ salary: 'desc' });
        break;
      case 'newest':
      default:
        orderBy.push({ publishedAt: 'desc' }, { createdAt: 'desc' });
        break;
    }

    const [total, jobs] = await Promise.all([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: jobIncludes,
      }),
    ]);

    let savedJobIds = new Set<string>();
    if (currentUserId && jobs.length > 0) {
      const userSaved = await prisma.savedJob.findMany({
        where: {
          userId: currentUserId,
          jobId: { in: jobs.map((j) => j.id) },
        },
        select: { jobId: true },
      });
      savedJobIds = new Set(userSaved.map((s) => s.jobId));
    }

    const formatted = jobs.map((j) => this.formatJob(j, savedJobIds));

    return {
      jobs: formatted,
      pagination: formatPagination(total, page, limit),
    };
  }

  public static async getPublicJobBySlugOrId(
    identifier: string,
    options?: { userIp?: string; userId?: string }
  ) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      identifier
    );

    const where: Prisma.JobWhereInput = {
      ...(isUuid ? { id: identifier } : { slug: identifier }),
      status: 'PUBLISHED',
    };

    const job = await prisma.job.findFirst({
      where,
      include: jobIncludes,
    });

    if (!job) {
      throw new NotFoundError('Job circular not found or not published yet');
    }

    // Non-blocking view tracking with hashed IP for privacy
    try {
      const ipHash = options?.userIp ? hashIpAddress(options.userIp) : null;
      await prisma.jobView.create({
        data: {
          jobId: job.id,
          userId: options?.userId || null,
          ipHash,
        },
      });
    } catch {
      // Ignored non-critical view logging failure
    }

    let savedJobIds = new Set<string>();
    if (options?.userId) {
      const isSaved = await prisma.savedJob.findUnique({
        where: {
          userId_jobId: {
            userId: options.userId,
            jobId: job.id,
          },
        },
      });
      if (isSaved) savedJobIds.add(job.id);
    }

    return this.formatJob(job, savedJobIds);
  }

  public static async getRelatedJobs(jobId: string, limit = 4) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        categories: true,
      },
    });

    if (!job) {
      throw new NotFoundError('Job not found');
    }

    const categoryIds = job.categories.map((c) => c.categoryId);

    const related = await prisma.job.findMany({
      where: {
        id: { not: jobId },
        status: 'PUBLISHED',
        OR: [
          { organizationId: job.organizationId },
          { categories: { some: { categoryId: { in: categoryIds } } } },
        ],
      },
      take: limit,
      orderBy: { publishedAt: 'desc' },
      include: jobIncludes,
    });

    return related.map((r) => this.formatJob(r));
  }

  public static async getAdminJobs(query: JobQueryFilters) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: Prisma.JobWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.featured !== undefined) {
      where.featured = query.featured;
    }

    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { title: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
        { organization: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }

    if (query.category) {
      where.categories = {
        some: {
          category: {
            slug: query.category,
          },
        },
      };
    }

    if (query.organization) {
      where.organization = {
        slug: query.organization,
      };
    }

    const [total, jobs] = await Promise.all([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: jobIncludes,
      }),
    ]);

    return {
      jobs: jobs.map((j) => this.formatJob(j)),
      pagination: formatPagination(total, page, limit),
    };
  }

  public static async getJobById(id: string) {
    const job = await prisma.job.findUnique({
      where: { id },
      include: jobIncludes,
    });

    if (!job) {
      throw new NotFoundError('Job circular not found');
    }

    return this.formatJob(job);
  }

  public static async createJob(input: CreateJobInput, userId: string) {
    // 1. Verify organization exists
    const organization = await prisma.organization.findUnique({
      where: { id: input.organizationId },
    });
    if (!organization) {
      throw new BadRequestError('Referenced organization does not exist');
    }

    // 2. Verify categories exist
    const categoryCount = await prisma.category.count({
      where: { id: { in: input.categoryIds } },
    });
    if (categoryCount !== input.categoryIds.length) {
      throw new BadRequestError('One or more selected categories do not exist');
    }

    // 3. Verify education levels exist
    const educationCount = await prisma.educationLevel.count({
      where: { id: { in: input.educationLevelIds } },
    });
    if (educationCount !== input.educationLevelIds.length) {
      throw new BadRequestError('One or more selected education levels do not exist');
    }

    // 4. Verify locations exist
    const locationCount = await prisma.location.count({
      where: { id: { in: input.locationIds } },
    });
    if (locationCount !== input.locationIds.length) {
      throw new BadRequestError('One or more selected locations do not exist');
    }

    // 5. Generate unique slug
    const slug = input.slug
      ? input.slug.trim()
      : await createUniqueSlug(input.title, async (s) => {
          const found = await prisma.job.findUnique({ where: { slug: s } });
          return !!found;
        });

    const status = input.status || 'DRAFT';
    const publishedAt =
      status === 'PUBLISHED'
        ? input.publishedAt
          ? new Date(input.publishedAt)
          : new Date()
        : input.publishedAt
        ? new Date(input.publishedAt)
        : null;

    // 6. Execute atomic transaction
    const job = await prisma.$transaction(async (tx) => {
      const newJob = await tx.job.create({
        data: {
          title: input.title.trim(),
          slug,
          organizationId: input.organizationId,
          description: input.description.trim(),
          responsibilities: input.responsibilities?.trim() || null,
          requirements: input.requirements?.trim() || null,
          eligibility: input.eligibility?.trim() || null,
          applicationProcess: input.applicationProcess?.trim() || null,
          vacancy: input.vacancy || null,
          salary: input.salary?.trim() || null,
          experience: input.experience?.trim() || null,
          ageLimit: input.ageLimit?.trim() || null,
          gender: input.gender?.trim() || null,
          applicationFee: input.applicationFee?.trim() || null,
          publishedAt,
          applicationStart: input.applicationStart ? new Date(input.applicationStart) : null,
          deadline: new Date(input.deadline),
          officialUrl: input.officialUrl?.trim() || null,
          applicationUrl: input.applicationUrl?.trim() || null,
          status,
          featured: !!input.featured,
          createdById: userId,
          categories: {
            create: input.categoryIds.map((cId) => ({ categoryId: cId })),
          },
          educationLevels: {
            create: input.educationLevelIds.map((eId) => ({ educationLevelId: eId })),
          },
          locations: {
            create: input.locationIds.map((lId) => ({ locationId: lId })),
          },
        },
        include: jobIncludes,
      });

      return newJob;
    });

    await AuditService.log({
      userId,
      action: 'JOB_CREATED',
      entity: 'Job',
      entityId: job.id,
      metadata: { title: job.title, slug: job.slug, status: job.status },
    });

    if (job.status === 'PUBLISHED') {
      JobMatchService.matchAndNotifyJob(job.id).catch((err) => {
        console.error(`⚠️ Job match notification background error for job ${job.id}:`, err);
      });
    }

    return this.formatJob(job);
  }

  public static async updateJob(id: string, input: UpdateJobInput, userId: string) {
    const existing = await prisma.job.findUnique({
      where: { id },
      include: {
        categories: true,
        educationLevels: true,
        locations: true,
      },
    });

    if (!existing) {
      throw new NotFoundError('Job circular not found');
    }

    if (input.organizationId && input.organizationId !== existing.organizationId) {
      const org = await prisma.organization.findUnique({ where: { id: input.organizationId } });
      if (!org) throw new BadRequestError('Referenced organization does not exist');
    }

    let slug = existing.slug;
    if (input.slug && input.slug.trim() !== existing.slug) {
      const dup = await prisma.job.findUnique({ where: { slug: input.slug.trim() } });
      if (dup && dup.id !== id) {
        throw new BadRequestError(`Slug '${input.slug}' is already taken`);
      }
      slug = input.slug.trim();
    } else if (input.title && input.title.trim() !== existing.title && !input.slug) {
      slug = await createUniqueSlug(input.title, async (s) => {
        const found = await prisma.job.findUnique({ where: { slug: s } });
        return !!found && found.id !== id;
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      // If relations are provided, sync them
      if (input.categoryIds) {
        await tx.jobCategory.deleteMany({ where: { jobId: id } });
        await tx.jobCategory.createMany({
          data: input.categoryIds.map((cId) => ({ jobId: id, categoryId: cId })),
        });
      }

      if (input.educationLevelIds) {
        await tx.jobEducation.deleteMany({ where: { jobId: id } });
        await tx.jobEducation.createMany({
          data: input.educationLevelIds.map((eId) => ({ jobId: id, educationLevelId: eId })),
        });
      }

      if (input.locationIds) {
        await tx.jobLocation.deleteMany({ where: { jobId: id } });
        await tx.jobLocation.createMany({
          data: input.locationIds.map((lId) => ({ jobId: id, locationId: lId })),
        });
      }

      const jobRecord = await tx.job.update({
        where: { id },
        data: {
          ...(input.title && { title: input.title.trim() }),
          slug,
          ...(input.organizationId && { organizationId: input.organizationId }),
          ...(input.description && { description: input.description.trim() }),
          ...(input.responsibilities !== undefined && {
            responsibilities: input.responsibilities ? input.responsibilities.trim() : null,
          }),
          ...(input.requirements !== undefined && {
            requirements: input.requirements ? input.requirements.trim() : null,
          }),
          ...(input.eligibility !== undefined && {
            eligibility: input.eligibility ? input.eligibility.trim() : null,
          }),
          ...(input.applicationProcess !== undefined && {
            applicationProcess: input.applicationProcess ? input.applicationProcess.trim() : null,
          }),
          ...(input.vacancy !== undefined && { vacancy: input.vacancy }),
          ...(input.salary !== undefined && { salary: input.salary ? input.salary.trim() : null }),
          ...(input.experience !== undefined && {
            experience: input.experience ? input.experience.trim() : null,
          }),
          ...(input.ageLimit !== undefined && {
            ageLimit: input.ageLimit ? input.ageLimit.trim() : null,
          }),
          ...(input.gender !== undefined && { gender: input.gender ? input.gender.trim() : null }),
          ...(input.applicationFee !== undefined && {
            applicationFee: input.applicationFee ? input.applicationFee.trim() : null,
          }),
          ...(input.publishedAt !== undefined && {
            publishedAt: input.publishedAt ? new Date(input.publishedAt) : null,
          }),
          ...(input.applicationStart !== undefined && {
            applicationStart: input.applicationStart ? new Date(input.applicationStart) : null,
          }),
          ...(input.deadline && { deadline: new Date(input.deadline) }),
          ...(input.officialUrl !== undefined && {
            officialUrl: input.officialUrl ? input.officialUrl.trim() : null,
          }),
          ...(input.applicationUrl !== undefined && {
            applicationUrl: input.applicationUrl ? input.applicationUrl.trim() : null,
          }),
          ...(input.status && { status: input.status }),
          ...(input.featured !== undefined && { featured: input.featured }),
          updatedById: userId,
        },
        include: jobIncludes,
      });

      return jobRecord;
    });

    await AuditService.log({
      userId,
      action: 'JOB_UPDATED',
      entity: 'Job',
      entityId: updated.id,
      metadata: { previousStatus: existing.status, newStatus: updated.status, title: updated.title },
    });

    return this.formatJob(updated);
  }

  public static async deleteJob(id: string, userId: string) {
    const existing = await prisma.job.findUnique({
      where: { id },
      select: { id: true, title: true, slug: true },
    });

    if (!existing) {
      throw new NotFoundError('Job circular not found');
    }

    await prisma.job.delete({ where: { id } });

    await AuditService.log({
      userId,
      action: 'JOB_DELETED',
      entity: 'Job',
      entityId: id,
      metadata: { title: existing.title, slug: existing.slug },
    });

    return { id, deleted: true };
  }

  public static async publishJob(id: string, userId: string) {
    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        categories: true,
        locations: true,
        educationLevels: true,
      },
    });

    if (!job) {
      throw new NotFoundError('Job circular not found');
    }

    // Enforce completeness check before publishing
    if (
      !job.title ||
      !job.description ||
      !job.deadline ||
      job.categories.length === 0 ||
      job.locations.length === 0 ||
      job.educationLevels.length === 0
    ) {
      throw new ValidationError(
        'Cannot publish job. Title, description, deadline, category, location, and education are required.'
      );
    }

    const updated = await prisma.job.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: job.publishedAt || new Date(),
        updatedById: userId,
      },
      include: jobIncludes,
    });

    await AuditService.log({
      userId,
      action: 'JOB_PUBLISHED',
      entity: 'Job',
      entityId: id,
      metadata: { title: updated.title, publishedAt: updated.publishedAt },
    });

    JobMatchService.matchAndNotifyJob(id).catch((err) => {
      console.error(`⚠️ Job match notification background error for job ${id}:`, err);
    });

    return this.formatJob(updated);
  }

  public static async unpublishJob(id: string, userId: string) {
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw new NotFoundError('Job not found');

    const updated = await prisma.job.update({
      where: { id },
      data: {
        status: 'DRAFT',
        updatedById: userId,
      },
      include: jobIncludes,
    });

    await AuditService.log({
      userId,
      action: 'JOB_UNPUBLISHED',
      entity: 'Job',
      entityId: id,
      metadata: { title: updated.title },
    });

    return this.formatJob(updated);
  }

  public static async closeJob(id: string, userId: string) {
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) throw new NotFoundError('Job not found');

    const updated = await prisma.job.update({
      where: { id },
      data: {
        status: 'CLOSED',
        updatedById: userId,
      },
      include: jobIncludes,
    });

    await AuditService.log({
      userId,
      action: 'JOB_CLOSED',
      entity: 'Job',
      entityId: id,
      metadata: { title: updated.title },
    });

    return this.formatJob(updated);
  }

  public static async addAttachment(
    jobId: string,
    data: { type: AttachmentTypeValue; url: string; title: string },
    userId: string
  ) {
    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundError('Job not found');

    const attachment = await prisma.jobAttachment.create({
      data: {
        jobId,
        type: data.type,
        url: data.url,
        title: data.title,
      },
    });

    await AuditService.log({
      userId,
      action: 'JOB_ATTACHMENT_ADDED',
      entity: 'JobAttachment',
      entityId: attachment.id,
      metadata: { jobId, title: attachment.title, type: attachment.type },
    });

    return attachment;
  }

  public static async deleteAttachment(jobId: string, attachmentId: string, userId: string) {
    const attachment = await prisma.jobAttachment.findFirst({
      where: { id: attachmentId, jobId },
    });

    if (!attachment) {
      throw new NotFoundError('Attachment not found for this job');
    }

    await prisma.jobAttachment.delete({ where: { id: attachmentId } });

    await AuditService.log({
      userId,
      action: 'JOB_ATTACHMENT_DELETED',
      entity: 'JobAttachment',
      entityId: attachmentId,
      metadata: { jobId, title: attachment.title },
    });

    return { id: attachmentId, deleted: true };
  }
}
