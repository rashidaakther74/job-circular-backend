import { prisma } from '../config/database';
import { EmailService } from './email.service';
import { NotificationService } from './notification.service';
import { stripHtml } from '../utils/sanitize';

export class JobMatchService {
  /**
   * Matches a published job circular with user preferences (categories & keywords)
   * and sends In-App notifications, Web Push, and Email alerts.
   * Hardened against duplicate alert spam, strips HTML markup for accurate keyword matching.
   */
  public static async matchAndNotifyJob(jobId: string): Promise<{ matchedCount: number }> {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        organization: true,
        categories: {
          include: {
            category: true,
          },
        },
      },
    });

    if (!job || job.status !== 'PUBLISHED') {
      return { matchedCount: 0 };
    }

    const categoryIds = job.categories.map((c) => c.categoryId);
    const plainDesc = stripHtml(job.description);
    const plainReq = stripHtml(job.requirements || '');
    const plainResp = stripHtml(job.responsibilities || '');
    const searchableText = `${job.title} ${plainDesc} ${plainReq} ${plainResp}`.toLowerCase();

    // 1. Find users who subscribed to any of this job's categories
    const categoryMatches = categoryIds.length > 0
      ? await prisma.userJobCategory.findMany({
          where: {
            categoryId: { in: categoryIds },
          },
          select: {
            userId: true,
          },
        })
      : [];

    // 2. Find all keywords configured by users
    const allUserKeywords = await prisma.userKeyword.findMany({
      select: {
        userId: true,
        keyword: true,
      },
    });

    // 3. Aggregate distinct matched user IDs
    const matchedUserIds = new Set<string>();

    for (const match of categoryMatches) {
      matchedUserIds.add(match.userId);
    }

    // High performance keyword grouping: test each distinct keyword only once
    const keywordUserMap = new Map<string, string[]>();
    for (const uk of allUserKeywords) {
      const kw = uk.keyword.toLowerCase().trim();
      if (kw.length >= 2) {
        const list = keywordUserMap.get(kw) || [];
        list.push(uk.userId);
        keywordUserMap.set(kw, list);
      }
    }

    for (const [kw, userIds] of keywordUserMap.entries()) {
      if (searchableText.includes(kw)) {
        for (const uid of userIds) {
          matchedUserIds.add(uid);
        }
      }
    }

    // Exclude job creator/author from alerts if present
    if (job.createdById) {
      matchedUserIds.delete(job.createdById);
    }

    if (matchedUserIds.size === 0) {
      return { matchedCount: 0 };
    }

    // 4. Anti-Spam Guard: Exclude users who have already received a notification for this job
    const existingNotifications = await prisma.notification.findMany({
      where: {
        jobId: job.id,
        userId: { in: Array.from(matchedUserIds) },
      },
      select: {
        userId: true,
      },
    });

    for (const existing of existingNotifications) {
      matchedUserIds.delete(existing.userId);
    }

    if (matchedUserIds.size === 0) {
      return { matchedCount: 0 };
    }

    // 5. Retrieve matched active users
    const users = await prisma.user.findMany({
      where: {
        id: { in: Array.from(matchedUserIds) },
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (users.length === 0) {
      return { matchedCount: 0 };
    }

    const orgName = job.organization?.name || 'A verified employer';
    const actionUrl = `/jobs/${job.slug || job.id}`;
    const deadlineStr = new Date(job.deadline).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    // 6. Create In-App Notifications in Database in bulk
    await prisma.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        jobId: job.id,
        type: 'JOB_ALERT',
        title: `New Job Match: ${job.title}`,
        message: `${orgName} has published "${job.title}" matching your preferences. Deadline: ${deadlineStr}.`,
        actionUrl,
      })),
    });

    // 7. Asynchronously trigger Web Push & Email deliveries without blocking
    const pushPromises = users.map((u) =>
      NotificationService.sendPushToUser(u.id, {
        title: `New Job Match: ${job.title}`,
        body: `${orgName}: ${job.title}. Apply before ${deadlineStr}.`,
        url: actionUrl,
        tag: `job-${job.id}`,
      }).catch((err) => {
        console.error(`Push delivery error for user ${u.id}:`, err?.message || err);
      })
    );

    const emailPromises = users.map((u) =>
      EmailService.sendJobAlertEmail(u.email, u.name, {
        id: job.id,
        title: job.title,
        slug: job.slug,
        organizationName: job.organization?.name,
        vacancy: job.vacancy,
        salary: job.salary,
        deadline: job.deadline,
      }).catch((err) => {
        console.error(`Email delivery error for ${u.email}:`, err?.message || err);
      })
    );

    // Run parallel deliveries gracefully
    Promise.allSettled([...pushPromises, ...emailPromises]).then(() => {
      console.log(`✅ [JobMatchEngine] Dispatched alerts to ${users.length} users for job: "${job.title}"`);
    });

    return { matchedCount: users.length };
  }
}
