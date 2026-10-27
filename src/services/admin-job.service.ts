import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { createUniqueSlug } from '../utils/slug';
import { NotFoundError } from '../utils/errors';
import { JobMatchService } from './job-match.service';

export const createJob = async (data: any, userId: string) => {
  const { categoryIds, locationIds, educationLevelIds, ...jobData } = data;

  const slug = await createUniqueSlug(jobData.title, async (s) => {
    const existing = await prisma.job.findUnique({ where: { slug: s } });
    return !!existing;
  });

  // Validate Organization
  const organization = await prisma.organization.findUnique({ where: { id: jobData.organizationId } });
  if (!organization) {
    throw new NotFoundError('Organization not found');
  }

  // Use a transaction to ensure data consistency
  const newJob = await prisma.$transaction(async (tx) => {
    // 1. Create the base Job
    const job = await tx.job.create({
      data: {
        ...jobData,
        slug,
        createdById: userId,
      },
    });

    // 2. Create relations in pivot tables
    if (categoryIds && categoryIds.length > 0) {
      await tx.jobCategory.createMany({
        data: categoryIds.map((categoryId: string) => ({
          jobId: job.id,
          categoryId,
        })),
      });
    }

    if (locationIds && locationIds.length > 0) {
      await tx.jobLocation.createMany({
        data: locationIds.map((locationId: string) => ({
          jobId: job.id,
          locationId,
        })),
      });
    }

    if (educationLevelIds && educationLevelIds.length > 0) {
      await tx.jobEducation.createMany({
        data: educationLevelIds.map((educationLevelId: string) => ({
          jobId: job.id,
          educationLevelId,
        })),
      });
    }

    return job;
  });

  if (newJob.status === 'PUBLISHED') {
    JobMatchService.matchAndNotifyJob(newJob.id).catch((err) => {
      console.error(`⚠️ Job match notification background error for job ${newJob.id}:`, err);
    });
  }

  return newJob;
};

export const updateJob = async (id: string, data: any, userId: string) => {
  const { categoryIds, locationIds, educationLevelIds, ...jobData } = data;

  // Check if job exists
  const existingJob = await prisma.job.findUnique({ where: { id } });
  if (!existingJob) {
    throw new NotFoundError('Job not found');
  }

  // Handle slug regeneration if title changes
  if (jobData.title && jobData.title !== existingJob.title) {
    jobData.slug = await createUniqueSlug(jobData.title, async (s) => {
      const existing = await prisma.job.findUnique({ where: { slug: s } });
      return !!existing;
    });
  }

  // Update inside a transaction to handle pivot tables safely
  const updatedJob = await prisma.$transaction(async (tx) => {
    // 1. Update basic job details
    const job = await tx.job.update({
      where: { id },
      data: {
        ...jobData,
        updatedById: userId,
      },
    });

    // 2. Re-create Categories (Delete old -> Insert new)
    if (categoryIds) {
      await tx.jobCategory.deleteMany({ where: { jobId: id } });
      if (categoryIds.length > 0) {
        await tx.jobCategory.createMany({
          data: categoryIds.map((categoryId: string) => ({
            jobId: id,
            categoryId,
          })),
        });
      }
    }

    // 3. Re-create Locations
    if (locationIds) {
      await tx.jobLocation.deleteMany({ where: { jobId: id } });
      if (locationIds.length > 0) {
        await tx.jobLocation.createMany({
          data: locationIds.map((locationId: string) => ({
            jobId: id,
            locationId,
          })),
        });
      }
    }

    // 4. Re-create Education Levels
    if (educationLevelIds) {
      await tx.jobEducation.deleteMany({ where: { jobId: id } });
      if (educationLevelIds.length > 0) {
        await tx.jobEducation.createMany({
          data: educationLevelIds.map((educationLevelId: string) => ({
            jobId: id,
            educationLevelId,
          })),
        });
      }
    }

    return job;
  });

  if (updatedJob.status === 'PUBLISHED' && existingJob.status !== 'PUBLISHED') {
    JobMatchService.matchAndNotifyJob(updatedJob.id).catch((err) => {
      console.error(`⚠️ Job match notification background error for job ${updatedJob.id}:`, err);
    });
  }

  return updatedJob;
};

export const getAllJobs = async (query: any = {}) => {
  const page = parseInt(query.page) || 1;
  const limit = parseInt(query.limit) || 10;
  const skip = (page - 1) * limit;

  // Simple query options
  const findOptions: Prisma.JobFindManyArgs = {
    skip,
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: {
      organization: {
        select: { name: true, logo: true },
      },
      categories: {
        include: { category: { select: { name: true } } },
      },
      locations: {
        include: { location: { select: { name: true } } },
      },
    },
  };

  const [jobs, total] = await Promise.all([
    prisma.job.findMany(findOptions),
    prisma.job.count(),
  ]);

  return {
    data: jobs,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getJobById = async (id: string) => {
  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      organization: true,
      categories: {
        include: { category: true },
      },
      locations: {
        include: { location: true },
      },
      educationLevels: {
        include: { educationLevel: true },
      },
    },
  });

  if (!job) {
    throw new NotFoundError('Job not found');
  }

  return job;
};

export const deleteJob = async (id: string) => {
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job) {
    throw new NotFoundError('Job not found');
  }

  // Because of `onDelete: Cascade` in Prisma schema for Pivot tables, 
  // deleting the Job will automatically delete related JobCategory, JobLocation, etc.
  await prisma.job.delete({ where: { id } });

  return { message: 'Job deleted successfully' };
};
