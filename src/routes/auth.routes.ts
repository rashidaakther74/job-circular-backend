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
  sendRegistrationOtpSchema,
  verifyRegistrationOtpSchema,
} from "../validations/auth.schema";
import { authenticate } from "../middleware/auth.middleware";
import {
  authLimiter,
  otpLimiter,
  registrationOtpLimiter,
} from "../middleware/rate-limit.middleware";

const router = Router();

// Registration Flow with Email Verification
router.post(
  "/send-registration-otp",
  registrationOtpLimiter,
  validate(sendRegistrationOtpSchema),
  AuthController.sendRegistrationOtp,
);

router.post(
  "/verify-registration-otp",
  authLimiter,
  validate(verifyRegistrationOtpSchema),
  AuthController.verifyRegistrationOtp,
);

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
