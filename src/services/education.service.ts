import { prisma } from '../config/database';
import { ConflictError, NotFoundError } from '../utils/errors';
import { createUniqueSlug } from '../utils/slug';
import { AuditService } from './audit.service';

export interface CreateEducationInput {
  name: string;
  slug?: string;
}

export interface UpdateEducationInput {
  name?: string;
  slug?: string;
}

export class EducationService {
  public static async getAllEducationLevels() {
    return prisma.educationLevel.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            jobs: {
              where: {
                job: {
                  status: 'PUBLISHED',
                },
              },
            },
          },
        },
      },
    });
  }

  public static async getEducationLevelById(id: string) {
    const level = await prisma.educationLevel.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            jobs: {
              where: {
                job: {
                  status: 'PUBLISHED',
                },
              },
            },
          },
        },
      },
    });

    if (!level) {
      throw new NotFoundError('Education level not found');
    }

    return level;
  }

  public static async createEducationLevel(input: CreateEducationInput, adminUserId: string) {
    const existingName = await prisma.educationLevel.findFirst({
      where: { name: { equals: input.name.trim(), mode: 'insensitive' } },
    });

    if (existingName) {
      throw new ConflictError(`Education level '${input.name}' already exists`);
    }

    const slug = input.slug
      ? input.slug.trim()
      : await createUniqueSlug(input.name, async (s) => {
          const found = await prisma.educationLevel.findUnique({ where: { slug: s } });
          return !!found;
        });

    const level = await prisma.educationLevel.create({
      data: {
        name: input.name.trim(),
        slug,
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'EDUCATION_LEVEL_CREATED',
      entity: 'EducationLevel',
      entityId: level.id,
      metadata: { name: level.name, slug: level.slug },
    });

    return level;
  }

  public static async updateEducationLevel(
    id: string,
    input: UpdateEducationInput,
    adminUserId: string
  ) {
    const existing = await prisma.educationLevel.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Education level not found');
    }

    if (input.name && input.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await prisma.educationLevel.findFirst({
        where: {
          name: { equals: input.name.trim(), mode: 'insensitive' },
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new ConflictError(`Education level '${input.name}' already exists`);
      }
    }

    let slug = existing.slug;
    if (input.slug && input.slug.trim() !== existing.slug) {
      const duplicateSlug = await prisma.educationLevel.findUnique({
        where: { slug: input.slug.trim() },
      });
      if (duplicateSlug && duplicateSlug.id !== id) {
        throw new ConflictError(`Slug '${input.slug}' is already taken`);
      }
      slug = input.slug.trim();
    } else if (input.name && input.name.trim() !== existing.name && !input.slug) {
      slug = await createUniqueSlug(input.name, async (s) => {
        const found = await prisma.educationLevel.findUnique({ where: { slug: s } });
        return !!found && found.id !== id;
      });
    }

    const updated = await prisma.educationLevel.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name.trim() }),
        slug,
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'EDUCATION_LEVEL_UPDATED',
      entity: 'EducationLevel',
      entityId: updated.id,
      metadata: { previous: existing, updated },
    });

    return updated;
  }

  public static async deleteEducationLevel(id: string, adminUserId: string) {
    const existing = await prisma.educationLevel.findUnique({
      where: { id },
      include: {
        _count: {
          select: { jobs: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundError('Education level not found');
    }

    if (existing._count.jobs > 0) {
      throw new ConflictError(
        `Cannot delete education level because it is assigned to ${existing._count.jobs} job(s)`
      );
    }

    await prisma.educationLevel.delete({ where: { id } });

    await AuditService.log({
      userId: adminUserId,
      action: 'EDUCATION_LEVEL_DELETED',
      entity: 'EducationLevel',
      entityId: id,
      metadata: { name: existing.name, slug: existing.slug },
    });

    return { id, deleted: true };
  }
}
