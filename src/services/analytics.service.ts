import { prisma } from '../config/database';

export class AnalyticsService {
  public static async getOverview() {
    const [
      totalUsers,
      totalJobs,
      publishedJobs,
      draftJobs,
      closedJobs,
      cancelledJobs,
      totalOrganizations,
      totalCategories,
      totalBookmarks,
      totalJobViews,
      recentApplications,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.job.count(),
      prisma.job.count({ where: { status: 'PUBLISHED' } }),
      prisma.job.count({ where: { status: 'DRAFT' } }),
      prisma.job.count({ where: { status: 'CLOSED' } }),
      prisma.job.count({ where: { status: 'CANCELLED' } }),
      prisma.organization.count(),
      prisma.category.count(),
      prisma.savedJob.count(),
      prisma.jobView.count(),
      prisma.applicationTracker.count(),
    ]);

    return {
      users: {
        total: totalUsers,
      },
      jobs: {
        total: totalJobs,
        published: publishedJobs,
        draft: draftJobs,
        closed: closedJobs,
        cancelled: cancelledJobs,
      },
      portal: {
        organizations: totalOrganizations,
        categories: totalCategories,
        bookmarks: totalBookmarks,
        views: totalJobViews,
        trackedApplications: recentApplications,
      },
    };
  }
}
