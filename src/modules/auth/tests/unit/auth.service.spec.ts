import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../../auth.service';
import { UsersService } from '../../../users/users.service';
import { EmailService } from '../../../emails/email.service';
import { EmailTestService } from '../../../emails/email-test.service';

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;
  let emailService: EmailService;
  let emailTestService: EmailTestService;

  const mockUser = {
    id: 1,
    email: 'test@example.com',
    password: 'hashedPassword'
  };

  const mockUsersService = {
    validateUser: jest.fn(),
    findByEmail: jest.fn(),
    setResetPasswordToken: jest.fn(),
    resetPassword: jest.fn()
  };

  const mockJwtService = {
    sign: jest.fn()
  };

  const mockEmailService = {
    sendPasswordResetEmail: jest.fn()
  };

  const mockEmailTestService = {
    sendTestPasswordReset: jest.fn(),
    transporter: { 
      sendMail: jest.fn()
    }
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: EmailService, useValue: mockEmailService },
        { provide: EmailTestService, useValue: mockEmailTestService }
      ]
    }).compile();

    authService = module.get<AuthService>(AuthService);
    usersService = module.get<UsersService>(UsersService);
    jwtService = module.get<JwtService>(JwtService);
    emailService = module.get<EmailService>(EmailService);
    emailTestService = module.get<EmailTestService>(EmailTestService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateUser', () => {
    it('should return user if credentials are valid', async () => {
      mockUsersService.validateUser.mockResolvedValue(mockUser);

      const result = await authService.validateUser('test@example.com', 'password');

      expect(result).toEqual(mockUser);
      expect(usersService.validateUser).toHaveBeenCalledWith('test@example.com', 'password');
    });

    it('should throw UnauthorizedException if credentials are invalid', async () => {
      mockUsersService.validateUser.mockResolvedValue(null);

      await expect(authService.validateUser('test@example.com', 'wrongpassword'))
        .rejects.toThrow(UnauthorizedException);
    });
  });

  describe('login', () => {
    it('should return access token and user data', async () => {
      const mockToken = 'mock.jwt.token';
      mockJwtService.sign.mockReturnValue(mockToken);

      const result = await authService.login(mockUser);

      expect(result).toEqual({
        access_token: mockToken,
        user: {
          id: mockUser.id,
          email: mockUser.email
        }
      });
      expect(jwtService.sign).toHaveBeenCalledWith({
        email: mockUser.email,
        sub: mockUser.id
      });
    });
  });

  describe('generateResetToken', () => {
    it('should generate a reset token and save it', async () => {
      const mockToken = 'randomToken123';
      const mockBuffer = Buffer.from(mockToken);
      
      const originalRandomBytes = require('crypto').randomBytes;
      require('crypto').randomBytes = jest.fn().mockReturnValue(mockBuffer);

      await authService.generateResetToken('test@example.com');

      expect(usersService.setResetPasswordToken).toHaveBeenCalledWith(
        'test@example.com',
        expect.any(String)
      );

      require('crypto').randomBytes = originalRandomBytes;
    });
  });

  describe('resetPassword', () => {
    it('should call usersService.resetPassword with correct parameters', async () => {
      const token = 'resetToken';
      const newPassword = 'newPassword123';

      await authService.resetPassword(token, newPassword);

      expect(usersService.resetPassword).toHaveBeenCalledWith(token, newPassword);
    });
  });
});