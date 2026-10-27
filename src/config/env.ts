import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z
    .string()
    .default('5000')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val > 0 && val <= 65535, {
      message: 'PORT must be a valid port number (1-65535)',
    }),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  FRONTEND_URL: z.string().min(1, 'FRONTEND_URL is required').default('http://localhost:3000'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters long'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters long'),
  ACCESS_TOKEN_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('30d'),
  STORAGE_ENDPOINT: z.string().optional().default(''),
  STORAGE_ACCESS_KEY: z.string().optional().default(''),
  STORAGE_SECRET_KEY: z.string().optional().default(''),
  STORAGE_BUCKET: z.string().optional().default(''),
  STORAGE_REGION: z.string().optional().default('auto'),
  RESEND_API_KEY: z.string().optional().default(''),
  EMAIL_FROM: z.string().optional().default('no-reply@jobs.com.bd'),
  SMTP_HOST: z.string().optional().default('smtp.gmail.com'),
  SMTP_PORT: z
    .string()
    .optional()
    .default('465')
    .transform((val) => parseInt(val, 10)),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  ADMIN_NAME: z.string().optional().default('System Administrator'),
  ADMIN_EMAIL: z.string().email().optional().default('admin@jobcircular.gov.bd'),
  ADMIN_PASSWORD: z.string().optional().default('AdminPassword123!'),
  VAPID_PUBLIC_KEY: z
    .string()
    .optional()
    .default('BNLxTR69mKVL_siANgXX8chEca5MYTyLUtf3-JPzkenVHJ3jeVp2Qg6BPEkjZE2W963WYxMGAshxtQrgxedchWA'),
  VAPID_PRIVATE_KEY: z
    .string()
    .optional()
    .default('so-cHAsAO0zn1k6mTH1-vCXBSxXJx9FMmtrkKagesKc'),
  VAPID_SUBJECT: z.string().optional().default('mailto:admin@jobcircular.gov.bd'),
});

const parseEnv = () => {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errorDetails = result.error.format();
    console.error('❌ Invalid environment variables configuration:');
    console.error(JSON.stringify(errorDetails, null, 2));
    throw new Error('Environment variables validation failed. Please check your .env file.');
  }

  return result.data;
};

export const env = parseEnv();
