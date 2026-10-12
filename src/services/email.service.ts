import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY || "re_mock_key");
const fromEmail =
  process.env.EMAIL_FROM || "Job Circular Portal <no-reply@jobs.com.bd>";

export class EmailService {
  /**
   * Send OTP Email for Password Reset
   */
  public static async sendPasswordResetOtp(
    to: string,
    otp: string,
  ): Promise<void> {
    const htmlTemplate = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 8px;">
      <div style="text-align: center; margin-bottom: 20px;">
        <h2 style="color: #0f172a;">Password Reset Request</h2>
      </div>
      <p style="color: #334155; font-size: 16px; line-height: 1.5;">
        Hello,
      </p>
      <p style="color: #334155; font-size: 16px; line-height: 1.5;">
        We received a request to reset your password. Please use the following 6-digit OTP code to complete the process. This code is valid for <strong>10 minutes</strong>.
      </p>
      <div style="text-align: center; margin: 30px 0;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #2563eb; background-color: #eff6ff; padding: 15px 30px; border-radius: 8px; display: inline-block;">
          ${otp}
        </span>
      </div>
      <p style="color: #334155; font-size: 16px; line-height: 1.5;">
        If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
      </p>
      <hr style="border: none; border-top: 1px solid #eaeaea; margin: 30px 0;" />
      <p style="color: #94a3b8; font-size: 14px; text-align: center;">
        &copy; ${new Date().getFullYear()} Job Circular Portal. All rights reserved.
      </p>
    </div>
    `;

    try {
      // If no API key is provided, log it for development purposes
      if (!process.env.RESEND_API_KEY) {
        console.log(`[MOCK EMAIL] OTP for ${to}: ${otp}`);
        return;
      }

      const { error } = await resend.emails.send({
        from: fromEmail,
        to,
        subject: "Password Reset OTP - Job Circular Portal",
        html: htmlTemplate,
      });

      if (error) {
        console.error("Failed to send OTP email:", error);
        throw new Error("Failed to send OTP email");
      }
    } catch (error) {
      console.error("EmailService Error:", error);
      // Don't throw to avoid user enumeration or breaking the flow completely.
    }
  }

  /**
   * Send OTP Email for Account Registration Verification
   */
  public static async sendRegistrationOtp(
    to: string,
    otp: string,
  ): Promise<void> {
    const htmlTemplate = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #0f172a; margin: 0 0 8px 0; font-size: 22px;">Verify Your Email Address</h2>
        <p style="color: #64748b; margin: 0; font-size: 14px;">Bangladesh Job Circular Portal</p>
      </div>
      <p style="color: #334155; font-size: 15px; line-height: 1.6;">
        Hello,
      </p>
      <p style="color: #334155; font-size: 15px; line-height: 1.6;">
        Thank you for starting your registration with the Bangladesh Job Circular Portal. To complete your account creation and verify that you own this email address, please enter the 6-digit verification code below:
      </p>
      <div style="text-align: center; margin: 32px 0;">
        <span style="font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #2563eb; background-color: #eff6ff; border: 1px dashed #93c5fd; padding: 16px 36px; border-radius: 8px; display: inline-block;">
          ${otp}
        </span>
      </div>
      <p style="color: #64748b; font-size: 14px; line-height: 1.6;">
        ⏱️ This security code is valid for <strong>10 minutes</strong>. For your security, do not share this code with anyone.
      </p>
      <p style="color: #64748b; font-size: 14px; line-height: 1.6;">
        If you did not attempt to register on our portal, you can safely ignore this email.
      </p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0;" />
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
        &copy; ${new Date().getFullYear()} Bangladesh Job Circular Portal. All rights reserved.
      </p>
    </div>
    `;

    try {
      if (!process.env.RESEND_API_KEY) {
        console.log(`\n========================================`);
        console.log(`🔑 [DEV REGISTRATION OTP]`);
        console.log(`📧 Recipient: ${to}`);
        console.log(`🔢 Code: ${otp}`);
        console.log(`========================================\n`);
        return;
      }

      const { error } = await resend.emails.send({
        from: fromEmail,
        to,
        subject: "Verify Your Email - Job Circular Portal",
        html: htmlTemplate,
      });

      if (error) {
        console.error("Failed to send Registration OTP email via Resend:", error.message || error);
        if (process.env.NODE_ENV === "development") {
          console.log(`\n========================================`);
          console.log(`🔑 [DEV REGISTRATION OTP FALLBACK]`);
          console.log(`📧 Recipient: ${to}`);
          console.log(`🔢 Code: ${otp}`);
          console.log(`========================================\n`);
          return;
        }
        throw new Error("Failed to send Registration OTP email");
      }
    } catch (error: any) {
      console.error("EmailService sendRegistrationOtp Error:", error?.message || error);
      if (process.env.NODE_ENV === "development") {
        console.log(`\n========================================`);
        console.log(`🔑 [DEV REGISTRATION OTP FALLBACK]`);
        console.log(`📧 Recipient: ${to}`);
        console.log(`🔢 Code: ${otp}`);
        console.log(`========================================\n`);
        return;
      }
      throw error;
    }
  }
}
