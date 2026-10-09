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
}
