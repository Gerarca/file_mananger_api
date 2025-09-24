import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor(private configService: ConfigService) {
    // Only local development configuration
    this.transporter = nodemailer.createTransport ({
      host: this.configService.get('EMAIL_HOST') || 'localhost',
      port: this.configService.get('EMAIL_PORT') || 587,
      secure: false, // true para 465, false para otros puertos
      auth: {
        user: this.configService.get('EMAIL_USER') || 'test@example.com',
        pass: this.configService.get('EMAIL_PASS') || 'password',
      },
      tls: {
        rejectUnauthorized: false
      }
    });
    this.verifyTransporter();
  }

  private async verifyTransporter(): Promise<void> {
    try {
      await this.transporter.verify();
      console.log('✅ Email transporter is ready');
    } catch (error) {
      console.warn('⚠️ Email transporter configuration failed:', error.message);
      console.log('📧 Using mock email service for development');
    }
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
    const resetUrl = `http://localhost:3000/auth/reset-password?token=${token}`;
    
    const mailOptions = {
      from: this.configService.get('EMAIL_FROM') || 'noreply@filemanager.com',
      to: email,
      subject: 'Recuperación de Contraseña - File Manager',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Recuperación de Contraseña</h2>
          <p>Hola,</p>
          <p>Has solicitado restablecer tu contraseña para tu cuenta en File Manager.</p>
          <p>Haz clic en el siguiente enlace para crear una nueva contraseña:</p>
          <p style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" 
               style="background-color: #007bff; color: white; padding: 12px 24px; 
                      text-decoration: none; border-radius: 4px; display: inline-block;">
               Restablecer Contraseña
            </a>
          </p>
          <p>O copia y pega este enlace en tu navegador:</p>
          <p style="background-color: #f8f9fa; padding: 10px; border-radius: 4px; 
                    word-break: break-all;">${resetUrl}</p>
          <p><strong>Este enlace expirará en 1 hora.</strong></p>
          <p>Si no solicitaste este cambio, por favor ignora este mensaje.</p>
          <br>
          <p>Saludos,<br>El equipo de File Manager</p>
        </div>
      `,
      text: `Para restablecer tu contraseña, visita el siguiente enlace: ${resetUrl}\n\nEste enlace expira en 1 hora.`
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      console.log('📧 Email sent successfully:', info.messageId);
      console.log('📋 Preview URL:', nodemailer.getTestMessageUrl(info));
      return true;
    } catch (error) {
      console.error('❌ Error sending email:', error);
      
      // En desarrollo, simular envío exitoso
      if (this.configService.get('NODE_ENV') === 'development') {
        console.log('🔄 Simulating email send in development mode');
        console.log('📧 To:', email);
        console.log('🔗 Reset URL:', resetUrl);
        console.log('🔑 Token:', token);
        return true;
      }
      
      return false;
    }
  }

  // Método para enviar emails genéricos
  async sendEmail(to: string, subject: string, html: string, text?: string): Promise<boolean> {
    const mailOptions = {
      from: this.configService.get('EMAIL_FROM') || 'noreply@filemanager.com',
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]*>/g, '')
    };

    try {
      await this.transporter.sendMail(mailOptions);
      return true;
    } catch (error) {
      console.error('Error sending email:', error);
      
      // En desarrollo, simular envío exitoso
      if (this.configService.get('NODE_ENV') === 'development') {
        console.log('Simulating email send in development mode');
        console.log('To:', to);
        console.log('Subject:', subject);
        return true;
      }
      
      return false;
    }
  }
}