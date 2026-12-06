import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST');
    const port = Number(this.configService.get<string>('SMTP_PORT'));
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');

    this.from =
      this.configService.get<string>('MAIL_FROM') || user || '';

    if (!host || !port || !user || !pass || !this.from) {
      this.logger.warn(
        'SMTP configuration is incomplete. Email sending is disabled.',
      );
      this.transporter = null;
      return;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  async sendWelcomeEmail(
    to: string,
    name: string,
  ): Promise<void> {
    if (!this.transporter) {
      this.logger.warn(
        `Cannot send welcome email to ${to}: SMTP is not configured.`,
      );
      return;
    }

    const safeName = this.escapeHtml(name);

    try {
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject: 'Welcome to Campus Events',
        text: `Hello ${name}, welcome to Campus Events!`,
        html: `
          <h2>Welcome to Campus Events!</h2>
          <p>Hello ${safeName},</p>
          <p>Your account has been created successfully.</p>
          <p>Thank you for joining Campus Events.</p>
        `,
      });

      this.logger.log(`Welcome email sent to ${to}`);
    } catch (error) {
      this.logger.error(
        `Failed to send welcome email to ${to}`,
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      };

      return entities[character];
    });
  }
}
