import { z } from "zod";

const passwordValidation = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .max(100, "Password must be under 100 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[\W_]/, "Password must contain at least one special character");

export const sendRegistrationOtpSchema = z.object({
  body: z
    .object({
      email: z
        .string()
        .email("Please provide a valid email address")
        .toLowerCase()
        .trim(),
    })
    .strict(),
});

export const verifyRegistrationOtpSchema = z.object({
  body: z
    .object({
      email: z
        .string()
        .email("Please provide a valid email address")
        .toLowerCase()
        .trim(),
      otp: z
        .string()
        .length(6, "OTP must be exactly 6 digits")
        .regex(/^\d+$/, "OTP must contain only numbers"),
    })
    .strict(),
});

export const registerSchema = z.object({
  body: z
    .object({
      name: z
        .string()
        .min(2, "Name must be at least 2 characters long")
        .max(100)
        .trim(),
      email: z
        .string()
        .email("Please provide a valid email address")
        .toLowerCase()
        .trim(),
      password: passwordValidation,
      registrationToken: z.string().optional(),
    })
    .strict(),
});

export const loginSchema = z.object({
  body: z
    .object({
      email: z
        .string()
        .email("Please provide a valid email address")
        .toLowerCase()
        .trim(),
      password: z.string().min(1, "Password is required"),
    })
    .strict(),
});

export const refreshTokenSchema = z.object({
  body: z
    .object({
      refreshToken: z.string().optional(),
    })
    .strict()
    .optional(),
});

export const forgotPasswordSchema = z.object({
  body: z
    .object({
      email: z
        .string()
        .email("Please provide a valid email address")
        .toLowerCase()
        .trim(),
    })
    .strict(),
});

export const verifyOtpSchema = z.object({
  body: z
    .object({
      email: z
        .string()
        .email("Please provide a valid email address")
        .toLowerCase()
        .trim(),
      otp: z
        .string()
        .length(6, "OTP must be exactly 6 digits")
        .regex(/^\d+$/, "OTP must contain only numbers"),
    })
    .strict(),
});

export const resetPasswordSchema = z.object({
  body: z
    .object({
      resetToken: z.string().min(1, "Reset token is required").optional(),
      token: z.string().min(1).optional(),
      newPassword: passwordValidation,
      email: z.string().optional(),
      otp: z.string().optional(),
    })
    .refine((data) => !!(data.resetToken || data.token), {
      message: "Reset token is required",
      path: ["resetToken"],
    }),
});
