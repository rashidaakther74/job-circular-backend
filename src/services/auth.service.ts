import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { prisma } from "../config/database";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  calculateExpiryDate,
} from "../utils/jwt";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  BadRequestError,
} from "../utils/errors";
import { Role } from "@prisma/client";
import { env } from "../config/env";
import { TokenPayload, UserRole } from "../types";
import { EmailService } from "./email.service";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  registrationToken?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    image: string | null;
    createdAt: Date;
  };
  accessToken: string;
  refreshToken: string;
}

export class AuthService {
  /**
   * Send Registration Verification OTP (Anti-abuse cooldown & rate limited)
   */
  public static async sendRegistrationOtp(email: string): Promise<{ message: string }> {
    const normalizedEmail = email.toLowerCase().trim();

    // 1. Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new ConflictError(
        "An account with this email address already exists. Please sign in instead."
      );
    }

    // 2. Cooldown check against email bombing / quota exhaustion (60 seconds minimum)
    const existingOtp = await prisma.otpVerification.findUnique({
      where: { email: normalizedEmail },
    });

    const COOLDOWN_MS = 60 * 1000;
    if (existingOtp && Date.now() - existingOtp.lastSentAt.getTime() < COOLDOWN_MS) {
      const waitSeconds = Math.ceil(
        (COOLDOWN_MS - (Date.now() - existingOtp.lastSentAt.getTime())) / 1000
      );
      throw new BadRequestError(
        `Please wait ${waitSeconds} seconds before requesting a new verification code.`
      );
    }

    // 3. Cryptographically secure 6-digit OTP generation
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // 4. Store hashed OTP in database
    await prisma.otpVerification.upsert({
      where: { email: normalizedEmail },
      update: {
        otpHash,
        purpose: "REGISTRATION",
        expiresAt,
        failedAttempts: 0,
        verified: false,
        verifiedAt: null,
        lastSentAt: new Date(),
      },
      create: {
        email: normalizedEmail,
        otpHash,
        purpose: "REGISTRATION",
        expiresAt,
        failedAttempts: 0,
        verified: false,
        lastSentAt: new Date(),
      },
    });

    // 5. Send Email via Resend
    await EmailService.sendRegistrationOtp(normalizedEmail, otp);

    return {
      message: `A 6-digit verification code has been sent to ${normalizedEmail}`,
    };
  }

  /**
   * Verify Registration OTP (with lockout on failed attempts & tamper-proof signed token)
   */
  public static async verifyRegistrationOtp(
    email: string,
    rawOtp: string
  ): Promise<{ verified: boolean; registrationToken: string }> {
    const normalizedEmail = email.toLowerCase().trim();

    const verification = await prisma.otpVerification.findUnique({
      where: { email: normalizedEmail },
    });

    if (!verification || verification.purpose !== "REGISTRATION") {
      throw new UnauthorizedError("Invalid or expired verification code");
    }

    if (verification.expiresAt < new Date()) {
      throw new UnauthorizedError("Verification code has expired. Please request a new one.");
    }

    const hashedInput = crypto.createHash("sha256").update(rawOtp.trim()).digest("hex");
    const isMatch =
      verification.otpHash.length === hashedInput.length &&
      crypto.timingSafeEqual(
        Buffer.from(verification.otpHash, "hex"),
        Buffer.from(hashedInput, "hex")
      );

    if (!isMatch) {
      const newAttempts = verification.failedAttempts + 1;

      // Lockout / purge after 3 failed attempts to prevent brute-forcing
      if (newAttempts >= 3) {
        await prisma.otpVerification.delete({
          where: { email: normalizedEmail },
        });
        throw new UnauthorizedError(
          "Maximum verification attempts exceeded. Please request a new code."
        );
      }

      await prisma.otpVerification.update({
        where: { email: normalizedEmail },
        data: { failedAttempts: newAttempts },
      });

      throw new UnauthorizedError("Invalid verification code");
    }

    // Success: mark as verified
    await prisma.otpVerification.update({
      where: { email: normalizedEmail },
      data: {
        verified: true,
        verifiedAt: new Date(),
        failedAttempts: 0,
      },
    });

    // Generate signed, tamper-proof registration token
    const registrationToken = jwt.sign(
      { email: normalizedEmail, purpose: "REGISTRATION_VERIFIED" },
      env.JWT_ACCESS_SECRET,
      { expiresIn: "15m" }
    );

    return {
      verified: true,
      registrationToken,
    };
  }

  /**
   * Register User (Enforces strict email verification guard to prevent bypass)
   */
  public static async register(input: RegisterInput): Promise<AuthResult> {
    const normalizedEmail = input.email.toLowerCase().trim();

    // 1. Check if user already exists
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new ConflictError(
        "An account with this email address already exists. Please sign in instead."
      );
    }

    // 2. Anti-Bypass Security Guard: Ensure this email has been verified with OTP
    let isVerified = false;

    // Check signed token if provided
    if (input.registrationToken) {
      try {
        const decoded = jwt.verify(input.registrationToken, env.JWT_ACCESS_SECRET) as {
          email?: string;
          purpose?: string;
        };
        if (decoded.email === normalizedEmail && decoded.purpose === "REGISTRATION_VERIFIED") {
          isVerified = true;
        }
      } catch {
        // Token invalid/expired, fall back to DB verification check
      }
    }

    // Check DB verification record
    if (!isVerified) {
      const verificationRecord = await prisma.otpVerification.findUnique({
        where: { email: normalizedEmail },
      });

      const isRecentlyVerified =
        verificationRecord &&
        verificationRecord.verified &&
        verificationRecord.verifiedAt &&
        Date.now() - verificationRecord.verifiedAt.getTime() < 15 * 60 * 1000;

      if (isRecentlyVerified) {
        isVerified = true;
      }
    }

    if (!isVerified) {
      throw new ForbiddenError(
        "Email verification required. Please verify your email with the 6-digit OTP code before completing registration."
      );
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(input.password, salt);

    // 3. Create user and immediately remove the OTP verification record (Anti-Replay)
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name: input.name.trim(),
          email: normalizedEmail,
          passwordHash,
          role: Role.USER,
        },
      });

      // Purge used OTP verification record to prevent reuse
      await tx.otpVerification.deleteMany({
        where: { email: normalizedEmail },
      });

      return newUser;
    });

    const payload: TokenPayload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
    };

    const accessToken = generateAccessToken(payload);
    const rawRefreshToken = generateRefreshToken(payload);

    // Save refresh token in database for revocation/rotation tracking
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawRefreshToken)
      .digest("hex");
    await prisma.refreshToken.create({
      data: {
        token: tokenHash,
        userId: user.id,
        expiresAt: calculateExpiryDate(env.REFRESH_TOKEN_EXPIRES_IN),
      },
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as UserRole,
        image: user.image,
        createdAt: user.createdAt,
      },
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }

  public static async login(input: LoginInput): Promise<AuthResult> {
    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase().trim() },
    });

    if (!user) {
      throw new UnauthorizedError("Invalid email or password");
    }

    if (!user.isActive) {
      throw new UnauthorizedError(
        "Your account has been deactivated. Please contact support.",
      );
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const payload: TokenPayload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
    };

    const accessToken = generateAccessToken(payload);
    const rawRefreshToken = generateRefreshToken(payload);

    const tokenHash = crypto
      .createHash("sha256")
      .update(rawRefreshToken)
      .digest("hex");
    await prisma.refreshToken.create({
      data: {
        token: tokenHash,
        userId: user.id,
        expiresAt: calculateExpiryDate(env.REFRESH_TOKEN_EXPIRES_IN),
      },
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as UserRole,
        image: user.image,
        createdAt: user.createdAt,
      },
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }

  public static async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;

    try {
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawRefreshToken)
        .digest("hex");
      await prisma.refreshToken.updateMany({
        where: { token: tokenHash },
        data: { revoked: true },
      });
    } catch {
      // Ignore logout errors
    }
  }

  public static async refresh(rawRefreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError("Refresh token is required");
    }

    try {
      verifyRefreshToken(rawRefreshToken);
    } catch {
      throw new UnauthorizedError("Invalid or expired refresh token");
    }

    const tokenHash = crypto
      .createHash("sha256")
      .update(rawRefreshToken)
      .digest("hex");
    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: tokenHash },
      include: { user: true },
    });

    if (
      !storedToken ||
      storedToken.revoked ||
      storedToken.expiresAt < new Date()
    ) {
      // Potential token reuse / compromise detected, revoke all user tokens
      if (storedToken?.userId) {
        await prisma.refreshToken.updateMany({
          where: { userId: storedToken.userId },
          data: { revoked: true },
        });
      }
      throw new UnauthorizedError("Invalid, expired or revoked refresh token");
    }

    if (!storedToken.user.isActive) {
      throw new UnauthorizedError("Account is inactive");
    }

    // Revoke old refresh token (Token rotation)
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revoked: true },
    });

    const payload: TokenPayload = {
      userId: storedToken.user.id,
      email: storedToken.user.email,
      name: storedToken.user.name,
      role: storedToken.user.role as UserRole,
    };

    const newAccessToken = generateAccessToken(payload);
    const newRawRefreshToken = generateRefreshToken(payload);

    const newTokenHash = crypto
      .createHash("sha256")
      .update(newRawRefreshToken)
      .digest("hex");
    await prisma.refreshToken.create({
      data: {
        token: newTokenHash,
        userId: storedToken.user.id,
        expiresAt: calculateExpiryDate(env.REFRESH_TOKEN_EXPIRES_IN),
      },
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken,
    };
  }

  public static async forgotPassword(email: string): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    // To prevent user enumeration, always return success even if user not found
    if (!user) return;

    // Cooldown check: prevent email spamming if an OTP was issued within the last 60 seconds
    const COOLDOWN_MS = 60 * 1000;
    if (
      user.resetOtpExpiry &&
      user.resetOtpExpiry.getTime() - Date.now() > 10 * 60 * 1000 - COOLDOWN_MS
    ) {
      return;
    }

    // Generate cryptographically secure 6-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
    const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetOtp: hashedOtp,
        resetOtpExpiry: expiry,
        otpFailedAttempts: 0,
      },
    });

    await EmailService.sendPasswordResetOtp(user.email, otp);
  }

  public static async verifyOtp(
    email: string,
    rawOtp: string,
  ): Promise<{ resetToken?: string; registrationToken?: string; verified: boolean }> {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // If user exists and has a resetOtp, process password reset verification
    if (user && user.resetOtp && user.resetOtpExpiry) {
      if (user.resetOtpExpiry < new Date()) {
        throw new UnauthorizedError("Invalid or expired OTP");
      }

      const hashedOtp = crypto.createHash("sha256").update(rawOtp.trim()).digest("hex");
      const isMatch =
        user.resetOtp.length === hashedOtp.length &&
        crypto.timingSafeEqual(
          Buffer.from(user.resetOtp, "hex"),
          Buffer.from(hashedOtp, "hex")
        );

      if (!isMatch) {
        const newAttempts = user.otpFailedAttempts + 1;

        if (newAttempts >= 3) {
          await prisma.user.update({
            where: { id: user.id },
            data: {
              resetOtp: null,
              resetOtpExpiry: null,
              otpFailedAttempts: 0,
            },
          });
          throw new UnauthorizedError(
            "Maximum OTP attempts reached. Please request a new OTP.",
          );
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { otpFailedAttempts: newAttempts },
        });
        throw new UnauthorizedError("Invalid or expired OTP");
      }

      // Success, reset attempts and nullify OTP to prevent reuse
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetOtp: null,
          resetOtpExpiry: null,
          otpFailedAttempts: 0,
        },
      });

      // Generate a short-lived, single-use JWT bound to the user's current passwordHash
      const resetToken = jwt.sign(
        { userId: user.id, email: user.email },
        env.JWT_ACCESS_SECRET + user.passwordHash,
        { expiresIn: "15m" },
      );

      return { resetToken, verified: true };
    }

    // Otherwise, check if there is an active registration OTP verification
    const pendingVerification = await prisma.otpVerification.findUnique({
      where: { email: normalizedEmail },
    });

    if (pendingVerification && pendingVerification.purpose === "REGISTRATION") {
      const result = await this.verifyRegistrationOtp(normalizedEmail, rawOtp);
      return {
        registrationToken: result.registrationToken,
        resetToken: result.registrationToken,
        verified: true,
      };
    }

    throw new UnauthorizedError("Invalid or expired OTP");
  }

  public static async resetPassword(
    resetToken: string,
    newPassword: string,
  ): Promise<void> {
    // We need the user's ID to fetch their passwordHash to verify the signature.
    // Decode without verifying first just to extract userId securely.
    const decoded = jwt.decode(resetToken) as {
      userId?: string;
      email?: string;
    } | null;
    if (!decoded || !decoded.userId) {
      throw new UnauthorizedError("Invalid or expired reset token");
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });

    if (!user) {
      throw new UnauthorizedError("Invalid or expired reset token");
    }

    // Now verify the token using the secret + passwordHash
    try {
      jwt.verify(resetToken, env.JWT_ACCESS_SECRET + user.passwordHash);
    } catch (error) {
      throw new UnauthorizedError(
        "Invalid, expired, or already used reset token",
      );
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          resetOtp: null,
          resetOtpExpiry: null,
          otpFailedAttempts: 0,
        },
      }),
      // Revoke all existing refresh tokens
      prisma.refreshToken.updateMany({
        where: { userId: user.id },
        data: { revoked: true },
      }),
    ]);
  }

  public static async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        image: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            savedJobs: true,
            applications: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError("User not found");
    }

    return user;
  }
}
