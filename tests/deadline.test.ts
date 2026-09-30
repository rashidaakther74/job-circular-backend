import { describe, it, expect } from 'vitest';
import {
  isExpired,
  isClosingSoon,
  getJobAvailabilityStatus,
} from '../src/utils/deadline';

describe('Deadline Utility Functions', () => {
  const referenceDate = new Date('2026-10-01T12:00:00.000Z');

  describe('isExpired', () => {
    it('returns true when deadline is in the past', () => {
      const pastDeadline = new Date('2026-09-30T12:00:00.000Z');
      expect(isExpired(pastDeadline, referenceDate)).toBe(true);
    });

    it('returns false when deadline is in the future', () => {
      const futureDeadline = new Date('2026-10-05T12:00:00.000Z');
      expect(isExpired(futureDeadline, referenceDate)).toBe(false);
    });

    it('returns true when deadline equals reference time', () => {
      expect(isExpired(referenceDate, referenceDate)).toBe(true);
    });
  });

  describe('isClosingSoon', () => {
    it('returns true when deadline is within 3 days in future', () => {
      const closingSoonDeadline = new Date('2026-10-03T12:00:00.000Z'); // 2 days away
      expect(isClosingSoon(closingSoonDeadline, 3, referenceDate)).toBe(true);
    });

    it('returns false when deadline is more than 3 days in future', () => {
      const farDeadline = new Date('2026-10-10T12:00:00.000Z'); // 9 days away
      expect(isClosingSoon(farDeadline, 3, referenceDate)).toBe(false);
    });

    it('returns false when deadline has already expired', () => {
      const pastDeadline = new Date('2026-09-25T12:00:00.000Z');
      expect(isClosingSoon(pastDeadline, 3, referenceDate)).toBe(false);
    });
  });

  describe('getJobAvailabilityStatus', () => {
    it('returns CANCELLED if database status is CANCELLED', () => {
      const futureDeadline = new Date('2026-10-15T12:00:00.000Z');
      expect(getJobAvailabilityStatus(futureDeadline, 'CANCELLED', referenceDate)).toBe('CANCELLED');
    });

    it('returns CLOSED if database status is CLOSED', () => {
      const futureDeadline = new Date('2026-10-15T12:00:00.000Z');
      expect(getJobAvailabilityStatus(futureDeadline, 'CLOSED', referenceDate)).toBe('CLOSED');
    });

    it('returns EXPIRED if deadline has passed', () => {
      const pastDeadline = new Date('2026-09-20T12:00:00.000Z');
      expect(getJobAvailabilityStatus(pastDeadline, 'PUBLISHED', referenceDate)).toBe('EXPIRED');
    });

    it('returns CLOSING_SOON if deadline is within 3 days', () => {
      const soonDeadline = new Date('2026-10-03T12:00:00.000Z');
      expect(getJobAvailabilityStatus(soonDeadline, 'PUBLISHED', referenceDate)).toBe('CLOSING_SOON');
    });

    it('returns OPEN if deadline is well in the future', () => {
      const futureDeadline = new Date('2026-10-20T12:00:00.000Z');
      expect(getJobAvailabilityStatus(futureDeadline, 'PUBLISHED', referenceDate)).toBe('OPEN');
    });
  });
});
