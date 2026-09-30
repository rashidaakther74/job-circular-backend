import { prisma } from '../config/database';
import { ConflictError, NotFoundError } from '../utils/errors';
import { createUniqueSlug } from '../utils/slug';
import { AuditService } from './audit.service';

export interface CreateLocationInput {
  name: string;
  slug?: string;
}

export interface UpdateLocationInput {
  name?: string;
  slug?: string;
}

export class LocationService {
  public static async getAllLocations() {
    return prisma.location.findMany({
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

  public static async getLocationById(id: string) {
    const location = await prisma.location.findUnique({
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

    if (!location) {
      throw new NotFoundError('Location not found');
    }

    return location;
  }

  public static async createLocation(input: CreateLocationInput, adminUserId: string) {
    const existingName = await prisma.location.findFirst({
      where: { name: { equals: input.name.trim(), mode: 'insensitive' } },
    });

    if (existingName) {
      throw new ConflictError(`Location '${input.name}' already exists`);
    }

    const slug = input.slug
      ? input.slug.trim()
      : await createUniqueSlug(input.name, async (s) => {
          const found = await prisma.location.findUnique({ where: { slug: s } });
          return !!found;
        });

    const location = await prisma.location.create({
      data: {
        name: input.name.trim(),
        slug,
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'LOCATION_CREATED',
      entity: 'Location',
      entityId: location.id,
      metadata: { name: location.name, slug: location.slug },
    });

    return location;
  }

  public static async updateLocation(
    id: string,
    input: UpdateLocationInput,
    adminUserId: string
  ) {
    const existing = await prisma.location.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Location not found');
    }

    if (input.name && input.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await prisma.location.findFirst({
        where: {
          name: { equals: input.name.trim(), mode: 'insensitive' },
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new ConflictError(`Location '${input.name}' already exists`);
      }
    }

    let slug = existing.slug;
    if (input.slug && input.slug.trim() !== existing.slug) {
      const duplicateSlug = await prisma.location.findUnique({
        where: { slug: input.slug.trim() },
      });
      if (duplicateSlug && duplicateSlug.id !== id) {
        throw new ConflictError(`Slug '${input.slug}' is already taken`);
      }
      slug = input.slug.trim();
    } else if (input.name && input.name.trim() !== existing.name && !input.slug) {
      slug = await createUniqueSlug(input.name, async (s) => {
        const found = await prisma.location.findUnique({ where: { slug: s } });
        return !!found && found.id !== id;
      });
    }

    const updated = await prisma.location.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name.trim() }),
        slug,
      },
    });

    await AuditService.log({
      userId: adminUserId,
      action: 'LOCATION_UPDATED',
      entity: 'Location',
      entityId: updated.id,
      metadata: { previous: existing, updated },
    });

    return updated;
  }

  public static async deleteLocation(id: string, adminUserId: string) {
    const existing = await prisma.location.findUnique({
      where: { id },
      include: {
        _count: {
          select: { jobs: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundError('Location not found');
    }

    if (existing._count.jobs > 0) {
      throw new ConflictError(
        `Cannot delete location because it is assigned to ${existing._count.jobs} job(s)`
      );
    }

    await prisma.location.delete({ where: { id } });

    await AuditService.log({
      userId: adminUserId,
      action: 'LOCATION_DELETED',
      entity: 'Location',
      entityId: id,
      metadata: { name: existing.name, slug: existing.slug },
    });

    return { id, deleted: true };
  }
}
