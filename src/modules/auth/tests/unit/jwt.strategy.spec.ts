import { Test, TestingModule } from '@nestjs/testing';
import { JwtStrategy } from '../../strategies/jwt.strategy';
import { UsersService } from '../../../users/users.service';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';

describe('JwtStrategy', () => {
  let jwtStrategy: JwtStrategy;
  let usersService: UsersService;

  const mockConfigService = {
    get: jest.fn().mockReturnValue('jwtSecret')
  };

  const mockUsersService = {
    findOne: jest.fn()
  };

  const mockUser = {
    id: 1,
    email: 'test@example.com'
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: UsersService, useValue: mockUsersService }
      ]
    }).compile();

    jwtStrategy = module.get<JwtStrategy>(JwtStrategy);
    usersService = module.get<UsersService>(UsersService);
  });

  describe('constructor', () => {
    it('should be defined', () => {
      expect(jwtStrategy).toBeDefined();
    });
  });

  describe('validate', () => {
    it('should return user if found', async () => {
      const payload = { sub: 1, email: 'test@example.com' };
      mockUsersService.findOne.mockResolvedValue(mockUser);

      const result = await jwtStrategy.validate(payload);

      expect(result).toEqual({
        id: mockUser.id,
        email: mockUser.email
      });
      expect(usersService.findOne).toHaveBeenCalledWith(payload.sub);
    });

    it('should throw UnauthorizedException if user not found', async () => {
      const payload = { sub: 999, email: 'nonexistent@example.com' };
      mockUsersService.findOne.mockResolvedValue(null);

      await expect(jwtStrategy.validate(payload)).rejects.toThrow(UnauthorizedException);
    });
  });
});