import { Resend } from "resend";
import nodemailer from "nodemailer";

// Nodemailer Gmail SMTP Transporter Setup
const getSmtpTransporter = () => {
  const user = process.env.SMTP_USER;
  const rawPass = process.env.SMTP_PASS || "";
  const pass = rawPass.replace(/["\s]/g, "");

  if (user && pass) {
    return nodemailer.createTransport({
      service: "gmail",
      auth: {
        user,
        pass,
      },
    });
  }
  return null;
};

const resend = new Resend(process.env.RESEND_API_KEY || "re_mock_key");
const fromEmail =
  process.env.EMAIL_FROM || "Job Circular Portal <no-reply@jobs.com.bd>";

export class EmailService {
  /**
   * Universal Dispatcher: Uses Nodemailer (delivers directly to ANY user inbox),
   * falls back to Resend or Development Terminal.
   */
  private static async dispatch(
    to: string,
    subject: string,
    html: string
  ): Promise<void> {
    const smtpTransporter = getSmtpTransporter();
    const smtpUser = process.env.SMTP_USER;

    // 1. Primary: Nodemailer Gmail SMTP (no domain restrictions, delivers directly to ANY user)
    if (smtpTransporter && smtpUser) {
      try {
        const info = await smtpTransporter.sendMail({
          from: `"Bangladesh Job Circular Portal" <${smtpUser}>`,
          to,
          subject,
          html,
        });
        console.log(
          `✉️ [SMTP] Email successfully dispatched directly to ${to} (MessageID: ${info.messageId})`
        );
        return;
      } catch (smtpError: any) {
        console.error("SMTP delivery failed, checking Resend fallback:", smtpError?.message || smtpError);
      }
    }

    // 2. Secondary: Resend API
    if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY !== "re_mock_key") {
      try {
        const { data, error } = await resend.emails.send({
          from: fromEmail,
          to,
          subject,
          html,
        });

        if (error) {
          throw new Error(error.message);
        }

        console.log(
          `✉️ [Resend] Email successfully dispatched to ${to} (ID: ${data?.id})`
        );
        return;
      } catch (resendError: any) {
        console.error("Resend delivery failed:", resendError?.message || resendError);
      }
    }

    // 3. Fallback: Console Logging in development
    if (process.env.NODE_ENV === "development") {
      console.log(`\n========================================`);
      console.log(`🔑 [DEV EMAIL DISPATCH FALLBACK]`);
      console.log(`📧 Recipient: ${to}`);
      console.log(`📋 Subject: ${subject}`);
      console.log(`========================================\n`);
    }
  }

  /**
   * Send OTP Email for Password Reset
   */
  public static async sendPasswordResetOtp(
    to: string,
    otp: string
  ): Promise<void> {
    const htmlTemplate = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #eaeaea; border-radius: 8px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #0f172a; margin: 0 0 8px 0; font-size: 22px;">Password Reset Request</h2>
        <p style="color: #64748b; margin: 0; font-size: 14px;">Bangladesh Job Circular Portal</p>
      </div>
      <p style="color: #334155; font-size: 15px; line-height: 1.6;">
        Hello,
      </p>
      <p style="color: #334155; font-size: 15px; line-height: 1.6;">
        We received a request to reset your password. Please use the following 6-digit OTP code to complete the process. This code is valid for <strong>10 minutes</strong>:
      </p>
      <div style="text-align: center; margin: 32px 0;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #2563eb; background-color: #eff6ff; padding: 16px 36px; border-radius: 8px; display: inline-block; border: 1px dashed #93c5fd;">
          ${otp}
        </span>
      </div>
      <p style="color: #64748b; font-size: 14px; line-height: 1.6;">
        If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
      </p>
      <hr style="border: none; border-top: 1px solid #eaeaea; margin: 28px 0;" />
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
        &copy; ${new Date().getFullYear()} Bangladesh Job Circular Portal. All rights reserved.
      </p>
    </div>
    `;

    if (process.env.NODE_ENV === "development") {
      console.log(`\n========================================`);
      console.log(`🔑 [PASSWORD RESET OTP]`);
      console.log(`📧 Recipient: ${to}`);
      console.log(`🔢 Code: ${otp}`);
      console.log(`========================================\n`);
    }

    await this.dispatch(
      to,
      "Password Reset OTP - Job Circular Portal",
      htmlTemplate
    );
  }

  /**
   * Send OTP Email for Account Registration Verification
   */
  public static async sendRegistrationOtp(
    to: string,
    otp: string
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

    if (process.env.NODE_ENV === "development") {
      console.log(`\n========================================`);
      console.log(`🔑 [REGISTRATION OTP]`);
      console.log(`📧 Recipient: ${to}`);
      console.log(`🔢 Code: ${otp}`);
      console.log(`========================================\n`);
    }

    await this.dispatch(
      to,
      "Verify Your Email - Job Circular Portal",
      htmlTemplate
    );
  }

  /**
   * Send Job Alert Email when a matching job circular is published
   */
  public static async sendJobAlertEmail(
    to: string,
    userName: string,
    job: {
      id: string;
      title: string;
      slug: string;
      organizationName?: string;
      vacancy?: number | null;
      salary?: string | null;
      deadline: Date | string;
    }
  ): Promise<void> {
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const jobUrl = `${frontendUrl}/jobs/${job.slug || job.id}`;
    const deadlineFormatted = new Date(job.deadline).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const htmlTemplate = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <span style="background-color: #dbeafe; color: #1d4ed8; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: bold; text-transform: uppercase;">
          New Job Match Alert
        </span>
        <h2 style="color: #0f172a; margin: 12px 0 6px 0; font-size: 22px;">Matching Job Circular Published!</h2>
        <p style="color: #64748b; margin: 0; font-size: 14px;">Bangladesh Job Circular Portal</p>
      </div>

      <p style="color: #334155; font-size: 15px; line-height: 1.6;">
        Hello <strong>${userName}</strong>,
      </p>
      <p style="color: #334155; font-size: 15px; line-height: 1.6;">
        A new job circular matching your preferred job categories or keywords has just been published on our portal:
      </p>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="color: #1e293b; margin: 0 0 8px 0; font-size: 18px;">${job.title}</h3>
        ${job.organizationName ? `<p style="color: #475569; margin: 0 0 12px 0; font-size: 14px; font-weight: 600;">🏢 ${job.organizationName}</p>` : ''}
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #64748b;">
          ${job.vacancy ? `<tr><td style="padding: 4px 0;">👥 <strong>Vacancy:</strong></td><td style="color: #1e293b; padding: 4px 0;">${job.vacancy} position(s)</td></tr>` : ''}
          ${job.salary ? `<tr><td style="padding: 4px 0;">💰 <strong>Salary:</strong></td><td style="color: #1e293b; padding: 4px 0;">${job.salary}</td></tr>` : ''}
          <tr><td style="padding: 4px 0;">⏰ <strong>Application Deadline:</strong></td><td style="color: #dc2626; font-weight: 600; padding: 4px 0;">${deadlineFormatted}</td></tr>
        </table>
      </div>

      <div style="text-align: center; margin: 28px 0;">
        <a href="${jobUrl}" style="background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: bold; font-size: 15px; display: inline-block;">
          View Job Circular & Apply
        </a>
      </div>

      <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; margin-top: 24px;">
        You received this notification because this job matches your saved Job Categories or Keywords preferences. You can update your preferences anytime from your profile dashboard.
      </p>

      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
        &copy; ${new Date().getFullYear()} Bangladesh Job Circular Portal. All rights reserved.
      </p>
    </div>
    `;

    await this.dispatch(
      to,
      `New Job Alert: ${job.title}`,
      htmlTemplate
    );
  }
}
