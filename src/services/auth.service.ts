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
} from "../utils/errors";
import { env } from "../config/env";
import { TokenPayload, UserRole } from "../types";
import { EmailService } from "./email.service";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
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
  public static async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (existing) {
      throw new ConflictError(
        "An account with this email address already exists",
      );
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(input.password, salt);

    const user = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email: input.email.toLowerCase().trim(),
        passwordHash,
        role: "USER",
      },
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
  ): Promise<{ resetToken: string }> {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user || !user.resetOtp || !user.resetOtpExpiry) {
      throw new UnauthorizedError("Invalid or expired OTP");
    }

    if (user.resetOtpExpiry < new Date()) {
      throw new UnauthorizedError("Invalid or expired OTP");
    }

    const hashedOtp = crypto.createHash("sha256").update(rawOtp).digest("hex");

    if (user.resetOtp !== hashedOtp) {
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

    return { resetToken };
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
