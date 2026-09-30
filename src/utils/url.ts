import crypto from 'crypto';

export const isValidUrl = (urlString: string): boolean => {
  try {
    const parsed = new URL(urlString);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const sanitizeUrl = (urlString?: string | null): string | null => {
  if (!urlString) return null;
  const trimmed = urlString.trim();
  if (!isValidUrl(trimmed)) return null;
  return trimmed;
};

/**
 * Creates a one-way anonymized hash for an IP address with a salt.
 * Ensures GDPR/privacy compliance while preventing duplicate view spam.
 */
export const hashIpAddress = (ip: string, salt = 'job_circular_ip_salt'): string => {
  return crypto.createHmac('sha256', salt).update(ip).digest('hex');
};
