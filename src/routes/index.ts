import { Router } from "express";
import authRoutes from "./auth.routes";
import jobRoutes from "./job.routes";
import organizationRoutes from "./organization.routes";
import applicationRoutes from "./application.routes";
import userRoutes from "./user.routes";
import adminRoutes from "./admin.routes";
import adminJobRoutes from "./admin-job.routes";
import taxonomyRoutes from "./taxonomy.routes";
import notificationRoutes from "./notification.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/jobs", jobRoutes);
router.use("/organizations", organizationRoutes);
router.use("/applications", applicationRoutes);
router.use("/users", userRoutes);
router.use("/notifications", notificationRoutes);
router.use("/admin/jobs", adminJobRoutes);
router.use("/admin", adminRoutes);

// Grouping taxonomy routes cleanly
router.use("/categories", taxonomyRoutes);
router.use("/locations", taxonomyRoutes);
router.use("/education-levels", taxonomyRoutes);

export default router;
