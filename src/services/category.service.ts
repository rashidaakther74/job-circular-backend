import { prisma } from '../config/database';
import { ConflictError, NotFoundError } from '../utils/errors';
import { createUniqueSlug } from '../utils/slug';
import { AuditService } from './audit.service';

export interface CreateCategoryInput {
  name: string;
  slug?: string;
  description?: string | null;
}

export interface UpdateCategoryInput {
  name?: string;
  slug?: string;
  description?: string | null;
}

export class CategoryService {
  public static async getAllCategories() {
    return prisma.category.findMany({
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

  public static async getCategoryBySlug(slug: string) {
    const category = await prisma.category.findUnique({
      where: { slug },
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

    if (!category) {
      throw new NotFoundError(`Category with slug '${slug}' not found`);
    }

    return category;
  }

  public static async createCategory(input: CreateCategoryInput, adminUserId: string) {
    const existingName = await prisma.category.findUnique({
      where: { name: input.name.trim() },
    });

    if (existingName) {
      throw new ConflictError(`Category '${input.name}' already exists`);
    }

    const slug = input.slug
      ? input.slug.trim()
      : await createUniqueSlug(input.name, async (s) => {
          const found = await prisma.category.findUnique({ where: { slug: s } });
          return !!found;
        });

    const category = await prisma.category.create({
      data: {
        name: input.name.trim(),
        slug,
        description: input.description?.trim() || null,
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'CATEGORY_CREATED',
      entity: 'Category',
      entityId: category.id,
      metadata: { name: category.name, slug: category.slug },
    });

    return category;
  }

  public static async updateCategory(
    id: string,
    input: UpdateCategoryInput,
    adminUserId: string
  ) {
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Category not found');
    }

    if (input.name && input.name.trim() !== existing.name) {
      const duplicateName = await prisma.category.findUnique({
        where: { name: input.name.trim() },
      });
      if (duplicateName && duplicateName.id !== id) {
        throw new ConflictError(`Category '${input.name}' already exists`);
      }
    }

    let slug = existing.slug;
    if (input.slug && input.slug.trim() !== existing.slug) {
      const duplicateSlug = await prisma.category.findUnique({
        where: { slug: input.slug.trim() },
      });
      if (duplicateSlug && duplicateSlug.id !== id) {
        throw new ConflictError(`Slug '${input.slug}' is already taken`);
      }
      slug = input.slug.trim();
    } else if (input.name && input.name.trim() !== existing.name && !input.slug) {
      slug = await createUniqueSlug(input.name, async (s) => {
        const found = await prisma.category.findUnique({ where: { slug: s } });
        return !!found && found.id !== id;
      });
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name.trim() }),
        slug,
        ...(input.description !== undefined && {
          description: input.description ? input.description.trim() : null,
        }),
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'CATEGORY_UPDATED',
      entity: 'Category',
      entityId: updated.id,
      metadata: { previous: existing, updated },
    });

    return updated;
  }

  public static async deleteCategory(id: string, adminUserId: string) {
    const existing = await prisma.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: { jobs: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundError('Category not found');
    }

    if (existing._count.jobs > 0) {
      throw new ConflictError(
        `Cannot delete category because it is assigned to ${existing._count.jobs} job(s)`
      );
    }

    await prisma.category.delete({ where: { id } });

    await AuditService.log({
      userId: adminUserId,
      action: 'CATEGORY_DELETED',
      entity: 'Category',
      entityId: id,
      metadata: { name: existing.name, slug: existing.slug },
    });

    return { id, deleted: true };
  }
}
