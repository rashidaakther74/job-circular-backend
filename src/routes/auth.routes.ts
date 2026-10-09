import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { validate } from "../middleware/validate.middleware";
import {
  loginSchema,
  registerSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
  resetPasswordSchema,
} from "../validations/auth.schema";
import { authenticate } from "../middleware/auth.middleware";
import { authLimiter, otpLimiter } from "../middleware/rate-limit.middleware";

const router = Router();

router.post(
  "/register",
  authLimiter,
  validate(registerSchema),
  AuthController.register,
);
router.post("/login", authLimiter, validate(loginSchema), AuthController.login);
router.post("/logout", AuthController.logout);
router.post(
  "/refresh",
  authLimiter,
  validate(refreshTokenSchema),
  AuthController.refresh,
);

// OTP & Password Reset Routes
router.post(
  "/forgot-password",
  otpLimiter,
  validate(forgotPasswordSchema),
  AuthController.forgotPassword,
);
router.post(
  "/verify-otp",
  authLimiter,
  validate(verifyOtpSchema),
  AuthController.verifyOtp,
);
router.post(
  "/reset-password",
  otpLimiter,
  validate(resetPasswordSchema),
  AuthController.resetPassword,
);

router.get("/me", authenticate, AuthController.getMe);

export default router;
