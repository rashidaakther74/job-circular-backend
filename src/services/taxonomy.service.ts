// Prisma client removed because it's not used
import { slugify } from '../utils/slugify';
import { ConflictError, NotFoundError } from '../utils/errors';
import { prisma } from '../config/database';

type TaxonomyModelType = 'category' | 'location' | 'educationLevel';

export class TaxonomyService {
  /**
   * Helper to get the correct prisma model delegate dynamically
   */
  private static getModel(model: TaxonomyModelType) {
    return prisma[model] as any; // Using any because Prisma delegates don't perfectly map to dynamic strings without extreme type gymnastics
  }

  /**
   * Generate a unique slug for a given name and model
   */
  private static async generateUniqueSlug(name: string, model: TaxonomyModelType, excludeId?: string): Promise<string> {
    const baseSlug = slugify(name);
    let slug = baseSlug;
    let counter = 1;

    while (true) {
      const existing = await this.getModel(model).findUnique({ where: { slug } });
      
      if (!existing || (excludeId && existing.id === excludeId)) {
        return slug;
      }
      
      // If it exists, append a random string or counter
      slug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;
      counter++;
      if(counter > 10) { // Fallback to avoid infinite loops
          slug = `${baseSlug}-${Date.now()}`;
      }
    }
  }

  public static async create(model: TaxonomyModelType, data: { name: string; description?: string }) {
    // Optional: We can throw conflict if the name already exists exactly
    const existing = await this.getModel(model).findFirst({
      where: { name: { equals: data.name, mode: 'insensitive' } }
    });

    if (existing) {
      throw new ConflictError(`This ${model} name already exists`);
    }

    const slug = await this.generateUniqueSlug(data.name, model);
    
    return this.getModel(model).create({
      data: {
        ...data,
        slug,
      },
    });
  }

  public static async getAll(model: TaxonomyModelType) {
    return this.getModel(model).findMany({
      orderBy: { name: 'asc' },
    });
  }

  public static async getByIdOrSlug(model: TaxonomyModelType, idOrSlug: string) {
    const record = await this.getModel(model).findFirst({
      where: {
        OR: [
          { id: idOrSlug },
          { slug: idOrSlug }
        ]
      }
    });

    if (!record) {
      throw new NotFoundError(`${model} not found`);
    }

    return record;
  }

  public static async update(model: TaxonomyModelType, id: string, data: { name?: string; description?: string }) {
    const existing = await this.getModel(model).findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError(`${model} not found`);
    }

    let slug = existing.slug;
    if (data.name && data.name !== existing.name) {
      const nameConflict = await this.getModel(model).findFirst({
        where: { 
          name: { equals: data.name, mode: 'insensitive' },
          id: { not: id }
        }
      });
      if (nameConflict) {
        throw new ConflictError(`This ${model} name already exists`);
      }
      slug = await this.generateUniqueSlug(data.name, model, id);
    }

    return this.getModel(model).update({
      where: { id },
      data: {
        ...data,
        ...(data.name && { slug }),
      },
    });
  }

  public static async delete(model: TaxonomyModelType, id: string) {
    const existing = await this.getModel(model).findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError(`${model} not found`);
    }

    return this.getModel(model).delete({
      where: { id }
    });
  }
}
