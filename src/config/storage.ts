import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { env } from './env';
import { BadRequestError } from '../utils/errors';

export interface UploadedFileMeta {
  url: string;
  key: string;
  filename: string;
  size: number;
  mimetype: string;
}

export interface FileInput {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export interface IStorageService {
  uploadFile(file: FileInput, folder?: string): Promise<UploadedFileMeta>;
  deleteFile(keyOrUrl: string): Promise<boolean>;
  validateFile(file: { originalname: string; mimetype: string; size: number }): void;
}

export const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

export const MAX_FILE_SIZES = {
  PDF: 10 * 1024 * 1024, // 10 MB
  IMAGE: 5 * 1024 * 1024, // 5 MB
};

export class BaseStorageService {
  public validateFile(file: { originalname: string; mimetype: string; size: number }): void {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExtensions = ALLOWED_MIME_TYPES[file.mimetype];

    if (!allowedExtensions || !allowedExtensions.includes(ext)) {
      throw new BadRequestError(
        `Invalid file type (${file.mimetype}). Allowed types: PDF, JPEG, PNG, WebP.`
      );
    }

    const maxSize =
      file.mimetype === 'application/pdf' ? MAX_FILE_SIZES.PDF : MAX_FILE_SIZES.IMAGE;

    if (file.size > maxSize) {
      const maxMb = Math.round(maxSize / (1024 * 1024));
      throw new BadRequestError(`File size exceeds the allowed limit of ${maxMb}MB.`);
    }

    // Security check against double extensions or executable files
    const dangerousExtensions = ['.exe', '.sh', '.bat', '.cmd', '.js', '.ts', '.php', '.py'];
    if (dangerousExtensions.some((dExt) => file.originalname.toLowerCase().includes(dExt))) {
      throw new BadRequestError('File contains prohibited executable extensions.');
    }
  }
}

/**
 * Local Storage Adapter for development or when cloud credentials are not supplied
 */
export class LocalStorageService extends BaseStorageService implements IStorageService {
  private uploadDir: string;

  constructor(uploadDir = path.join(process.cwd(), 'uploads')) {
    super();
    this.uploadDir = uploadDir;
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  public async uploadFile(file: FileInput, folder = 'attachments'): Promise<UploadedFileMeta> {
    this.validateFile(file);

    const targetDir = path.join(this.uploadDir, folder);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const randomHex = crypto.randomBytes(12).toString('hex');
    const safeFilename = `${Date.now()}-${randomHex}${ext}`;
    const filePath = path.join(targetDir, safeFilename);

    await fs.promises.writeFile(filePath, file.buffer);

    const relativePath = `/uploads/${folder}/${safeFilename}`.replace(/\\/g, '/');
    const publicUrl = `${env.FRONTEND_URL || `http://localhost:${env.PORT}`}${relativePath}`;

    return {
      url: publicUrl,
      key: `${folder}/${safeFilename}`,
      filename: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  public async deleteFile(keyOrUrl: string): Promise<boolean> {
    try {
      const cleanKey = keyOrUrl.replace(/^\/uploads\//, '');
      const filePath = path.join(this.uploadDir, cleanKey);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

/**
 * S3 / Cloudflare R2 Storage Adapter placeholder for production integration
 */
export class S3StorageService extends BaseStorageService implements IStorageService {
  private endpoint: string;
  private bucket: string;

  constructor(endpoint: string, bucket: string) {
    super();
    this.endpoint = endpoint;
    this.bucket = bucket;
  }

  public async uploadFile(file: FileInput, folder = 'attachments'): Promise<UploadedFileMeta> {
    this.validateFile(file);

    const ext = path.extname(file.originalname).toLowerCase();
    const randomHex = crypto.randomBytes(12).toString('hex');
    const key = `${folder}/${Date.now()}-${randomHex}${ext}`;

    // Cloudflare R2 / S3 standard URL scheme
    const url = `${this.endpoint}/${this.bucket}/${key}`;

    return {
      url,
      key,
      filename: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  public async deleteFile(_keyOrUrl: string): Promise<boolean> {
    // S3 deletion hook
    return true;
  }
}

export const getStorageService = (): IStorageService => {
  if (
    env.STORAGE_ENDPOINT &&
    env.STORAGE_ACCESS_KEY &&
    env.STORAGE_SECRET_KEY &&
    env.STORAGE_BUCKET
  ) {
    return new S3StorageService(env.STORAGE_ENDPOINT, env.STORAGE_BUCKET);
  }
  return new LocalStorageService();
};

export const storageService = getStorageService();
