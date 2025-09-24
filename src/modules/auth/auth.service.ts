import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { EmailService } from '../emails/email.service';
import { EmailTestService } from '../emails/email-test.service';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  private emailTestService: EmailTestService;

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private emailService: EmailService,
  ) {
    this.emailTestService = new EmailTestService();
  }

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.usersService.validateUser(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return user;
  }

  async login(user: any) {
    const payload = { email: user.email, sub: user.id };
    
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
      },
    };
  }

  async generateResetToken(email: string): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    await this.usersService.setResetPasswordToken(email, token);
    return token;
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    await this.usersService.resetPassword(token, newPassword);
  }

  async sendPasswordResetEmail(email: string): Promise<{success: boolean; message: string}> {
    try {
      const user = await this.usersService.findByEmail(email);
      if (!user) {
        return { success: true, message: 'If the email exists, a reset link has been sent' };
      }

      const token = await this.generateResetToken(email);

      const emailSent = await this.emailService.sendPasswordResetEmail(email, token);
      
      if (emailSent) {
        return { success: true, message: 'Password reset email sent successfully' };
      }

      console.log('🔄 Falling back to test email service...');
      const testResult = await this.emailTestService.sendTestPasswordReset(email, token);
      
      if (testResult.success) {
        return { 
          success: true, 
          message: `Test email sent. Preview URL: ${testResult.previewUrl}` 
        };
      }

      console.log('🔑 Reset token (development):', token);
      return { 
        success: true, 
        message: 'In development mode - check console for reset token' 
      };

    } catch (error) {
      console.error('Error in password reset process:', error);
      return { 
        success: false, 
        message: 'Error sending password reset email' 
      };
    }
  }
}