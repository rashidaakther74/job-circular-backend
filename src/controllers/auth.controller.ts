import { Request, Response, NextFunction, CookieOptions } from "express";
import { AuthService } from "../services/auth.service";
import { sendSuccess } from "../utils/response";
import { env } from "../config/env";
import { UnauthorizedError } from "../utils/errors";

const REFRESH_COOKIE_NAME = "jid";

const getCookieOptions = (): CookieOptions => {
  const isDev = env.NODE_ENV === "development";

  return {
    httpOnly: true,
    secure: !isDev,
    sameSite: isDev ? "lax" : "none",
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days in ms
    path: "/",
  };
};

// const getCookieOptions = () => ({
//   httpOnly: true,
//   secure: env.NODE_ENV === "production",
//   sameSite: (env.NODE_ENV === "production" ? "strict" : "lax") as
//     | "strict"
//     | "lax",
//   maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days in ms
//   path: "/",
// });

export class AuthController {
  public static sendRegistrationOtp = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email } = req.body;
      const result = await AuthService.sendRegistrationOtp(email);
      sendSuccess(res, null, result.message, 200);
    } catch (error) {
      next(error);
    }
  };

  public static verifyRegistrationOtp = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email, otp } = req.body;
      const result = await AuthService.verifyRegistrationOtp(email, otp);
      sendSuccess(
        res,
        {
          verified: result.verified,
          registrationToken: result.registrationToken,
        },
        "Email verified successfully.",
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  public static register = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { name, email, password, registrationToken } = req.body;
      const result = await AuthService.register({
        name,
        email,
        password,
        registrationToken,
      });

      // Set Refresh Token in secure HttpOnly cookie
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions());

      sendSuccess(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
        },
        "Registration successful",
        201,
      );
    } catch (error) {
      next(error);
    }
  };

  public static login = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email, password } = req.body;
      const result = await AuthService.login({ email, password });

      // Set Refresh Token in secure HttpOnly cookie
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions());

      sendSuccess(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
        },
        "Login successful",
      );
    } catch (error) {
      next(error);
    }
  };

  public static logout = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const refreshToken =
        req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;

      await AuthService.logout(refreshToken);

      res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
        path: "/",
      });

      sendSuccess(res, { loggedOut: true }, "Successfully logged out");
    } catch (error) {
      next(error);
    }
  };

  public static refresh = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const refreshToken =
        req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;

      if (!refreshToken) {
        throw new UnauthorizedError("No refresh token provided");
      }

      const result = await AuthService.refresh(refreshToken);

      // Rotate Refresh Token cookie
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions());

      sendSuccess(
        res,
        {
          accessToken: result.accessToken,
        },
        "Access token refreshed successfully",
      );
    } catch (error) {
      next(error);
    }
  };

  public static forgotPassword = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email } = req.body;
      await AuthService.forgotPassword(email);

      sendSuccess(
        res,
        null,
        "If an account with that email exists, we have sent a password reset OTP.",
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  public static verifyOtp = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email, otp } = req.body;
      const result = await AuthService.verifyOtp(email, otp);

      sendSuccess(
        res,
        {
          resetToken: result.resetToken,
          registrationToken: result.registrationToken,
          verified: result.verified,
        },
        "OTP verified successfully.",
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  public static resetPassword = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const resetToken = req.body.resetToken || req.body.token;
      const { newPassword } = req.body;
      await AuthService.resetPassword(resetToken, newPassword);

      // Also clear cookies to force re-login just to be fully secure across devices
      res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
        path: "/",
      });

      sendSuccess(
        res,
        null,
        "Password has been reset successfully. Please log in with your new password.",
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  public static getMe = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Authentication required");
      }

      const user = await AuthService.getCurrentUser(req.user.id);
      sendSuccess(res, { user });
    } catch (error) {
      next(error);
    }
  };
}
