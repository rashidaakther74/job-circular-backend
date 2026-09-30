import { prisma } from '../config/database';
import { ConflictError, NotFoundError } from '../utils/errors';
import { createUniqueSlug } from '../utils/slug';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';
import { getJobAvailabilityStatus } from '../utils/deadline';
import { AuditService } from './audit.service';

export interface CreateOrganizationInput {
  name: string;
  slug?: string;
  description?: string | null;
  logo?: string | null;
  website?: string | null;
}

export interface UpdateOrganizationInput {
  name?: string;
  slug?: string;
  description?: string | null;
  logo?: string | null;
  website?: string | null;
}

export class OrganizationService {
  public static async getAllOrganizations(query: RawPaginationQuery & { search?: string }) {
    const { page, limit, skip } = getPaginationParams(query);
    const search = query.search?.trim();

    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { description: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [total, organizations] = await Promise.all([
      prisma.organization.count({ where }),
      prisma.organization.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: {
              jobs: {
                where: {
                  status: 'PUBLISHED',
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      organizations,
      pagination: formatPagination(total, page, limit),
    };
  }

  public static async getOrganizationBySlug(slug: string) {
    const organization = await prisma.organization.findUnique({
      where: { slug },
      include: {
        _count: {
          select: {
            jobs: {
              where: {
                status: 'PUBLISHED',
              },
            },
          },
        },
      },
    });

    if (!organization) {
      throw new NotFoundError(`Organization with slug '${slug}' not found`);
    }

    return organization;
  }

  public static async getOrganizationJobs(slug: string, query: RawPaginationQuery) {
    const organization = await this.getOrganizationBySlug(slug);
    const { page, limit, skip } = getPaginationParams(query);

    const where = {
      organizationId: organization.id,
      status: 'PUBLISHED' as const,
    };

    const [total, jobs] = await Promise.all([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { deadline: 'asc' },
        include: {
          categories: { include: { category: true } },
          locations: { include: { location: true } },
          educationLevels: { include: { educationLevel: true } },
        },
      }),
    ]);

    const formattedJobs = jobs.map((job) => ({
      ...job,
      availabilityStatus: getJobAvailabilityStatus(job.deadline, job.status),
      categories: job.categories.map((c) => c.category),
      locations: job.locations.map((l) => l.location),
      educationLevels: job.educationLevels.map((e) => e.educationLevel),
    }));

    return {
      organization,
      jobs: formattedJobs,
      pagination: formatPagination(total, page, limit),
    };
  }

  public static async createOrganization(input: CreateOrganizationInput, adminUserId: string) {
    const existingName = await prisma.organization.findFirst({
      where: { name: { equals: input.name.trim(), mode: 'insensitive' } },
    });

    if (existingName) {
      throw new ConflictError(`Organization '${input.name}' already exists`);
    }

    const slug = input.slug
      ? input.slug.trim()
      : await createUniqueSlug(input.name, async (s) => {
          const found = await prisma.organization.findUnique({ where: { slug: s } });
          return !!found;
        });

    const organization = await prisma.organization.create({
      data: {
        name: input.name.trim(),
        slug,
        description: input.description?.trim() || null,
        logo: input.logo?.trim() || null,
        website: input.website?.trim() || null,
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'ORGANIZATION_CREATED',
      entity: 'Organization',
      entityId: organization.id,
      metadata: { name: organization.name, slug: organization.slug },
    });

    return organization;
  }

  public static async updateOrganization(
    id: string,
    input: UpdateOrganizationInput,
    adminUserId: string
  ) {
    const existing = await prisma.organization.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Organization not found');
    }

    if (input.name && input.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await prisma.organization.findFirst({
        where: {
          name: { equals: input.name.trim(), mode: 'insensitive' },
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new ConflictError(`Organization '${input.name}' already exists`);
      }
    }

    let slug = existing.slug;
    if (input.slug && input.slug.trim() !== existing.slug) {
      const duplicateSlug = await prisma.organization.findUnique({
        where: { slug: input.slug.trim() },
      });
      if (duplicateSlug && duplicateSlug.id !== id) {
        throw new ConflictError(`Slug '${input.slug}' is already taken`);
      }
      slug = input.slug.trim();
    } else if (input.name && input.name.trim() !== existing.name && !input.slug) {
      slug = await createUniqueSlug(input.name, async (s) => {
        const found = await prisma.organization.findUnique({ where: { slug: s } });
        return !!found && found.id !== id;
      });
    }

    const updated = await prisma.organization.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name.trim() }),
        slug,
        ...(input.description !== undefined && {
          description: input.description ? input.description.trim() : null,
        }),
        ...(input.logo !== undefined && { logo: input.logo ? input.logo.trim() : null }),
        ...(input.website !== undefined && {
          website: input.website ? input.website.trim() : null,
        }),
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'ORGANIZATION_UPDATED',
      entity: 'Organization',
      entityId: updated.id,
      metadata: { previous: existing, updated },
    });

    return updated;
  }

  public static async deleteOrganization(id: string, adminUserId: string) {
    const existing = await prisma.organization.findUnique({
      where: { id },
      include: {
        _count: {
          select: { jobs: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundError('Organization not found');
    }

    if (existing._count.jobs > 0) {
      throw new ConflictError(
        `Cannot delete organization because it has ${existing._count.jobs} associated job(s)`
      );
    }

    await prisma.organization.delete({ where: { id } });

    await AuditService.log({
      userId: adminUserId,
      action: 'ORGANIZATION_DELETED',
      entity: 'Organization',
      entityId: id,
      metadata: { name: existing.name, slug: existing.slug },
    });

    return { id, deleted: true };
  }
}
