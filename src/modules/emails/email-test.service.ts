import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailTestService {
  private testAccount: nodemailer.TestAccount;
  private transporter: nodemailer.Transporter;

  constructor() {
    this.initializeTestAccount();
  }

  private async initializeTestAccount(): Promise<void> {    
    try {
      this.testAccount = await nodemailer.createTestAccount();
      //only local
      this.transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: this.testAccount.user,
          pass: this.testAccount.pass,
        },
      });

      console.log('✅ Ethereal Email test account created');
      console.log('📧 Test Email:', this.testAccount.user);
      console.log('🔑 Test Password:', this.testAccount.pass);
      console.log('🌐 Web Interface: https://ethereal.email/');

    } catch (error) {
      console.error('❌ Error creating test email account:', error);
    }
  }

  async sendTestPasswordReset(email: string, token: string): Promise<{success: boolean, previewUrl?: string}> {
    const resetUrl = `http://localhost:3000/auth/reset-password?token=${token}`;
    
    const mailOptions = {
      from: '"File Manager" <noreply@filemanager.com>',
      to: email,
      subject: 'Password Reset Test - File Manager',
      html: this.getResetEmailTemplate(resetUrl),
      text: `Password reset link: ${resetUrl}`
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      const previewUrl = nodemailer.getTestMessageUrl(info);
      
      console.log('📧 Test email sent!');
      
      if (previewUrl) {
        console.log('📋 Preview URL:', previewUrl);
        return { success: true, previewUrl };
      } else {
        console.log('📋 No preview URL available');
        return { success: true };
      }
      
    } catch (error) {
      console.error('❌ Error sending test email:', error);
      return { success: false };
    }
  }

  private getResetEmailTemplate(resetUrl: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
          <meta charset="utf-8">
          <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: #007bff; color: white; padding: 20px; text-align: center; }
              .content { background: #f9f9f9; padding: 20px; }
              .button { display: inline-block; background: #007bff; color: white; 
                       padding: 12px 24px; text-decoration: none; border-radius: 4px; }
              .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          </style>
      </head>
      <body>
          <div class="container">
              <div class="header">
                  <h1>File Manager</h1>
                  <h2>Password Reset</h2>
              </div>
              <div class="content">
                  <p>Hello,</p>
                  <p>You requested to reset your password for your File Manager account.</p>
                  <p>Click the button below to reset your password:</p>
                  <p style="text-align: center;">
                      <a href="${resetUrl}" class="button">Reset Password</a>
                  </p>
                  <p>Or copy this link to your browser:</p>
                  <p><code>${resetUrl}</code></p>
                  <p><strong>This link will expire in 1 hour.</strong></p>
                  <p>If you didn't request this, please ignore this email.</p>
              </div>
              <div class="footer">
                  <p>This is a test email from File Manager</p>
              </div>
          </div>
      </body>
      </html>
    `;
  }
}