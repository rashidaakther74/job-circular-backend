import { describe, it, expect, vi, beforeEach } from 'vitest';
import { jobIdParamSchema, savedJobsQuerySchema } from '../src/validations/bookmark.schema';
import { BookmarkService } from '../src/services/bookmark.service';
import { prisma } from '../src/config/database';
import { NotFoundError } from '../src/utils/errors';

vi.mock('../src/config/database', () => {
  const mockPrisma = {
    job: {
      findUnique: vi.fn(),
    },
    savedJob: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    applicationTracker: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  return { prisma: mockPrisma };
});

describe('Bookmark Validations & Schema Constraints', () => {
  const validUuid = '123e4567-e89b-12d3-a456-426614174000';

  describe('jobIdParamSchema', () => {
    it('passes for a valid UUID jobId param', () => {
      const payload = {
        params: {
          jobId: validUuid,
        },
      };
      const result = jobIdParamSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.params.jobId).toBe(validUuid);
      }
    });

    it('rejects an invalid non-UUID jobId', () => {
      const payload = {
        params: {
          jobId: 'invalid-job-id-123',
        },
      };
      const result = jobIdParamSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects an empty jobId', () => {
      const payload = {
        params: {
          jobId: '',
        },
      };
      const result = jobIdParamSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe('savedJobsQuerySchema', () => {
    it('accepts valid pagination, search, and status filter', () => {
      const payload = {
        query: {
          page: '1',
          limit: '20',
          search: 'Bangladesh Bank',
          status: 'OPEN',
        },
      };
      const result = savedJobsQuerySchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.query.page).toBe('1');
        expect(result.data.query.limit).toBe('20');
        expect(result.data.query.search).toBe('Bangladesh Bank');
        expect(result.data.query.status).toBe('OPEN');
      }
    });

    it('accepts CLOSING_SOON and EXPIRED statuses', () => {
      const result1 = savedJobsQuerySchema.safeParse({ query: { status: 'CLOSING_SOON' } });
      const result2 = savedJobsQuerySchema.safeParse({ query: { status: 'EXPIRED' } });
      const result3 = savedJobsQuerySchema.safeParse({ query: { status: 'ALL' } });

      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(result3.success).toBe(true);
    });

    it('rejects invalid status filter values', () => {
      const payload = {
        query: {
          status: 'INVALID_STATUS',
        },
      };
      const result = savedJobsQuerySchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });
});

describe('BookmarkService (Idempotency & Toggle Engine)', () => {
  const userId = 'user-uuid-1111';
  const jobId = 'job-uuid-2222';
  const mockDate = new Date('2026-10-30T12:00:00.000Z');

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('saveJob (Idempotent)', () => {
    it('creates a new bookmark when not previously saved', () => {
      vi.mocked(prisma.job.findUnique).mockResolvedValueOnce({
        id: jobId,
        title: 'Assistant Director',
        status: 'PUBLISHED',
      } as any);

      vi.mocked(prisma.savedJob.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.savedJob.create).mockResolvedValueOnce({
        userId,
        jobId,
        createdAt: mockDate,
      } as any);

      return BookmarkService.saveJob(userId, jobId).then((result) => {
        expect(result.isBookmarked).toBe(true);
        expect(result.alreadySaved).toBe(false);
        expect(result.jobId).toBe(jobId);
        expect(result.userId).toBe(userId);
      });
    });

    it('gracefully returns existing bookmark without error when already bookmarked (idempotent)', () => {
      vi.mocked(prisma.job.findUnique).mockResolvedValueOnce({
        id: jobId,
        title: 'Assistant Director',
        status: 'PUBLISHED',
      } as any);

      vi.mocked(prisma.savedJob.findUnique).mockResolvedValueOnce({
        userId,
        jobId,
        createdAt: mockDate,
      } as any);

      return BookmarkService.saveJob(userId, jobId).then((result) => {
        expect(result.isBookmarked).toBe(true);
        expect(result.alreadySaved).toBe(true);
        expect(result.jobId).toBe(jobId);
        expect(prisma.savedJob.create).not.toHaveBeenCalled();
      });
    });

    it('throws NotFoundError if the job circular does not exist', async () => {
      vi.mocked(prisma.job.findUnique).mockResolvedValueOnce(null);

      await expect(BookmarkService.saveJob(userId, jobId)).rejects.toThrow(NotFoundError);
    });
  });

  describe('removeJob (Idempotent)', () => {
    it('removes the bookmark when it exists', () => {
      vi.mocked(prisma.savedJob.findUnique).mockResolvedValueOnce({
        userId,
        jobId,
        createdAt: mockDate,
      } as any);

      vi.mocked(prisma.savedJob.delete).mockResolvedValueOnce({} as any);

      return BookmarkService.removeJob(userId, jobId).then((result) => {
        expect(result.removed).toBe(true);
        expect(result.isBookmarked).toBe(false);
        expect(result.alreadyRemoved).toBe(false);
        expect(result.jobId).toBe(jobId);
      });
    });

    it('gracefully returns success when the bookmark does not exist (idempotent)', () => {
      vi.mocked(prisma.savedJob.findUnique).mockResolvedValueOnce(null);

      return BookmarkService.removeJob(userId, jobId).then((result) => {
        expect(result.removed).toBe(true);
        expect(result.isBookmarked).toBe(false);
        expect(result.alreadyRemoved).toBe(true);
        expect(prisma.savedJob.delete).not.toHaveBeenCalled();
      });
    });
  });

  describe('toggleBookmark (Atomic Transaction)', () => {
    it('creates bookmark when currently unbookmarked', async () => {
      vi.mocked(prisma.job.findUnique).mockResolvedValueOnce({
        id: jobId,
        title: 'Assistant Director',
        status: 'PUBLISHED',
      } as any);

      vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) => {
        const tx = {
          savedJob: {
            findUnique: vi.fn().mockResolvedValueOnce(null),
            create: vi.fn().mockResolvedValueOnce({ userId, jobId, createdAt: mockDate }),
          },
        };
        return cb(tx);
      });

      const result = await BookmarkService.toggleBookmark(userId, jobId);
      expect(result.isBookmarked).toBe(true);
      expect(result.action).toBe('SAVED');
      expect(result.jobId).toBe(jobId);
    });

    it('deletes bookmark when currently bookmarked', async () => {
      vi.mocked(prisma.job.findUnique).mockResolvedValueOnce({
        id: jobId,
        title: 'Assistant Director',
        status: 'PUBLISHED',
      } as any);

      vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) => {
        const tx = {
          savedJob: {
            findUnique: vi.fn().mockResolvedValueOnce({ userId, jobId }),
            delete: vi.fn().mockResolvedValueOnce({}),
          },
        };
        return cb(tx);
      });

      const result = await BookmarkService.toggleBookmark(userId, jobId);
      expect(result.isBookmarked).toBe(false);
      expect(result.action).toBe('REMOVED');
      expect(result.jobId).toBe(jobId);
    });
  });

  describe('getBookmarkStatus', () => {
    it('returns isBookmarked: true and savedAt when bookmark exists', async () => {
      vi.mocked(prisma.savedJob.findUnique).mockResolvedValueOnce({
        userId,
        jobId,
        createdAt: mockDate,
      } as any);

      const result = await BookmarkService.getBookmarkStatus(userId, jobId);
      expect(result.isBookmarked).toBe(true);
      expect(result.savedAt).toBe(mockDate);
    });

    it('returns isBookmarked: false and savedAt: null when bookmark does not exist', async () => {
      vi.mocked(prisma.savedJob.findUnique).mockResolvedValueOnce(null);

      const result = await BookmarkService.getBookmarkStatus(userId, jobId);
      expect(result.isBookmarked).toBe(false);
      expect(result.savedAt).toBeNull();
    });
  });

  describe('getUserSavedJobs', () => {
    it('cross-references application tracker and attaches applicationStatus', async () => {
      const mockSavedJob = {
        userId,
        jobId,
        createdAt: mockDate,
        job: {
          id: jobId,
          title: 'Senior Officer',
          slug: 'senior-officer-1',
          organization: { name: 'Bangladesh Bank' },
          description: 'Job description text',
          salary: '৳22,000 - ৳53,060',
          vacancy: 10,
          publishedAt: new Date(),
          deadline: new Date(Date.now() + 864000000), // 10 days in future
          status: 'PUBLISHED',
          categories: [],
          locations: [],
          educationLevels: [],
        },
      };

      vi.mocked(prisma.savedJob.count).mockResolvedValueOnce(1);
      vi.mocked(prisma.savedJob.findMany).mockResolvedValueOnce([mockSavedJob] as any);

      vi.mocked(prisma.applicationTracker.findMany).mockResolvedValueOnce([
        {
          jobId,
          status: 'APPLIED',
        },
      ] as any);

      const result = await BookmarkService.getUserSavedJobs(userId, { page: '1', limit: '10' });

      expect(result.savedJobs.length).toBe(1);
      expect(result.savedJobs[0].isApplied).toBe(true);
      expect(result.savedJobs[0].applicationStatus).toBe('APPLIED');
      expect(result.savedJobs[0].job.title).toBe('Senior Officer');
      expect(result.pagination.total).toBe(1);
    });
  });
});
