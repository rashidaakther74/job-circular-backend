export const BANGLADESH_TIMEZONE = 'Asia/Dhaka';
export const DEFAULT_CLOSING_SOON_DAYS = 3;

export type JobAvailabilityStatus = 'OPEN' | 'CLOSING_SOON' | 'EXPIRED' | 'CLOSED' | 'CANCELLED';

/**
 * Returns current timestamp in Bangladesh Time (UTC+6)
 */
export const getBangladeshNow = (): Date => {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  // Bangladesh is UTC + 6 hours (360 minutes)
  const bdOffset = 6 * 60 * 60 * 1000;
  return new Date(utc + bdOffset);
};

/**
 * Converts any date to a comparable Date instance
 */
const toDate = (date: Date | string | number): Date => {
  return date instanceof Date ? date : new Date(date);
};

/**
 * Checks if a given deadline has passed according to Bangladesh Time
 */
export const isExpired = (deadline: Date | string | number, referenceDate?: Date): boolean => {
  const deadlineDate = toDate(deadline);
  const now = referenceDate || new Date();
  return deadlineDate.getTime() <= now.getTime();
};

/**
 * Checks if deadline is within the threshold days (default: 3 days) and has not expired
 */
export const isClosingSoon = (
  deadline: Date | string | number,
  thresholdDays = DEFAULT_CLOSING_SOON_DAYS,
  referenceDate?: Date
): boolean => {
  const deadlineDate = toDate(deadline);
  const now = referenceDate || new Date();

  if (deadlineDate.getTime() <= now.getTime()) {
    return false;
  }

  const thresholdMs = thresholdDays * 24 * 60 * 60 * 1000;
  const timeDifference = deadlineDate.getTime() - now.getTime();

  return timeDifference <= thresholdMs;
};

/**
 * Computes dynamic availability status considering database status and deadline
 */
export const getJobAvailabilityStatus = (
  deadline: Date | string | number,
  dbStatus: string,
  referenceDate?: Date
): JobAvailabilityStatus => {
  if (dbStatus === 'CANCELLED') {
    return 'CANCELLED';
  }

  if (dbStatus === 'CLOSED') {
    return 'CLOSED';
  }

  if (isExpired(deadline, referenceDate)) {
    return 'EXPIRED';
  }

  if (isClosingSoon(deadline, DEFAULT_CLOSING_SOON_DAYS, referenceDate)) {
    return 'CLOSING_SOON';
  }

  return 'OPEN';
};
