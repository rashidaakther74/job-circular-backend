import { Request, Response, NextFunction } from 'express';
import { TaxonomyService } from '../services/taxonomy.service';
import { sendSuccess } from '../utils/response';

type TaxonomyModelType = 'category' | 'location' | 'educationLevel';

export class TaxonomyController {
  private static getModelFromPath(path: string): TaxonomyModelType {
    if (path.includes('categories')) return 'category';
    if (path.includes('locations')) return 'location';
    if (path.includes('education-levels')) return 'educationLevel';
    throw new Error('Invalid taxonomy route');
  }

  public static getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const model = TaxonomyController.getModelFromPath(req.baseUrl);
      const records = await TaxonomyService.getAll(model);
      sendSuccess(res, records);
    } catch (error) {
      next(error);
    }
  };

  public static getByIdOrSlug = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const model = TaxonomyController.getModelFromPath(req.baseUrl);
      const record = await TaxonomyService.getByIdOrSlug(model, req.params.idOrSlug);
      sendSuccess(res, record);
    } catch (error) {
      next(error);
    }
  };

  public static create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const model = TaxonomyController.getModelFromPath(req.baseUrl);
      const record = await TaxonomyService.create(model, req.body);
      sendSuccess(res, record, `${model} created successfully`, 201);
    } catch (error) {
      next(error);
    }
  };

  public static update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const model = TaxonomyController.getModelFromPath(req.baseUrl);
      const record = await TaxonomyService.update(model, req.params.id, req.body);
      sendSuccess(res, record, `${model} updated successfully`);
    } catch (error) {
      next(error);
    }
  };

  public static delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const model = TaxonomyController.getModelFromPath(req.baseUrl);
      const record = await TaxonomyService.delete(model, req.params.id);
      sendSuccess(res, record, `${model} deleted successfully`);
    } catch (error) {
      next(error);
    }
  };
}
