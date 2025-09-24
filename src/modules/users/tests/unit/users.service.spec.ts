import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../../users.service';
import { User } from '../../entities/user.entity';
import { CreateUserDto } from '../../dto/create-user.dto';
import { UpdateUserDto } from '../../dto/update-user.dto';

// Mock de bcrypt
jest.mock('bcryptjs');

describe('UsersService', () => {
  let usersService: UsersService;
  let usersRepository: Repository<User>;

  const mockUser: User = {
    id: 1,
    email: 'test@example.com',
    password: 'hashedPassword123',
    resetPasswordToken: '',
    resetPasswordExpires: new Date(),
    files: [],
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockUsersRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUsersRepository,
        },
      ],
    }).compile();

    usersService = module.get<UsersService>(UsersService);
    usersRepository = module.get<Repository<User>>(getRepositoryToken(User));
    
    // Resetear todos los mocks
    jest.clearAllMocks();
    
    // Mock por defecto para bcrypt.hash
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createUserDto: CreateUserDto = {
      email: 'test@example.com',
      password: 'Password123!',
    };

    it('should create a new user successfully', async () => {
      // Mock: No existe usuario con el mismo email
      mockUsersRepository.findOne.mockResolvedValue(null);
      mockUsersRepository.create.mockReturnValue(mockUser);
      mockUsersRepository.save.mockResolvedValue(mockUser);

      const result = await usersService.create(createUserDto);

      expect(mockUsersRepository.findOne).toHaveBeenCalledWith({
        where: { email: createUserDto.email },
      });
      expect(bcrypt.hash).toHaveBeenCalledWith(createUserDto.password, 12);
      expect(mockUsersRepository.create).toHaveBeenCalledWith({
        ...createUserDto,
        password: 'hashedPassword',
      });
      expect(mockUsersRepository.save).toHaveBeenCalledWith(mockUser);
      expect(result).toEqual(mockUser);
    });

    it('should throw BadRequestException if email already exists', async () => {
      // Mock: Ya existe un usuario con el mismo email
      mockUsersRepository.findOne.mockResolvedValue(mockUser);

      await expect(usersService.create(createUserDto))
        .rejects.toThrow(BadRequestException);
      
      await expect(usersService.create(createUserDto))
        .rejects.toThrow('Email already exists');
    });
  });

  describe('findAll', () => {
    it('should return an array of users', async () => {
      const users = [mockUser, { ...mockUser, id: 2 }];
      mockUsersRepository.find.mockResolvedValue(users);

      const result = await usersService.findAll();

      expect(mockUsersRepository.find).toHaveBeenCalled();
      expect(result).toEqual(users);
      expect(result.length).toBe(2);
    });

    it('should return empty array if no users exist', async () => {
      mockUsersRepository.find.mockResolvedValue([]);

      const result = await usersService.findAll();

      expect(result).toEqual([]);
      expect(result.length).toBe(0);
    });
  });

  describe('findOne', () => {
    it('should return a user by id', async () => {
      mockUsersRepository.findOne.mockResolvedValue(mockUser);

      const result = await usersService.findOne(1);

      expect(mockUsersRepository.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(result).toEqual(mockUser);
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUsersRepository.findOne.mockResolvedValue(null);

      await expect(usersService.findOne(999))
        .rejects.toThrow(NotFoundException);
      
      await expect(usersService.findOne(999))
        .rejects.toThrow('User not found');
    });
  });

  describe('findByEmail', () => {
    it('should return a user by email', async () => {
      mockUsersRepository.findOne.mockResolvedValue(mockUser);

      const result = await usersService.findByEmail('test@example.com');

      expect(mockUsersRepository.findOne).toHaveBeenCalledWith({ 
        where: { email: 'test@example.com' } 
      });
      expect(result).toEqual(mockUser);
    });

    it('should return null if user not found by email', async () => {
      mockUsersRepository.findOne.mockResolvedValue(null);

      const result = await usersService.findByEmail('nonexistent@example.com');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update user successfully', async () => {
      const updateUserDto: UpdateUserDto = {
        email: 'updated@example.com',
        password: 'NewPassword123!',
      };

      const existingUser = { ...mockUser };
      const updatedUser = { 
        ...existingUser, 
        email: updateUserDto.email, 
        password: 'hashedNewPassword' 
      };

      mockUsersRepository.findOne.mockResolvedValue(existingUser);
      mockUsersRepository.save.mockResolvedValue(updatedUser);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedNewPassword');

      const result = await usersService.update(1, { ...updateUserDto }); 

      expect(mockUsersRepository.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(bcrypt.hash).toHaveBeenCalledWith('NewPassword123!', 12);
      expect(mockUsersRepository.save).toHaveBeenCalledWith(updatedUser);
      expect(result).toEqual(updatedUser);
    });

    it('should update user without password hashing if password not provided', async () => {
      const updateWithoutPassword: UpdateUserDto = {
        email: 'updated@example.com',
      };
      const existingUser = { ...mockUser };
      const updatedUser = { ...existingUser, ...updateWithoutPassword };

      mockUsersRepository.findOne.mockResolvedValue(existingUser);
      mockUsersRepository.save.mockResolvedValue(updatedUser);

      const result = await usersService.update(1, updateWithoutPassword);

      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(mockUsersRepository.save).toHaveBeenCalledWith(updatedUser);
      expect(result).toEqual(updatedUser);
    });

    it('should throw NotFoundException if user to update not found', async () => {
      const updateUserDto: UpdateUserDto = {
        email: 'updated@example.com',
        password: 'NewPassword123!',
      };

      mockUsersRepository.findOne.mockResolvedValue(null);

      await expect(usersService.update(999, updateUserDto))
        .rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should remove user successfully', async () => {
      mockUsersRepository.findOne.mockResolvedValue(mockUser);
      mockUsersRepository.remove.mockResolvedValue(mockUser);

      await usersService.remove(1);

      expect(mockUsersRepository.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(mockUsersRepository.remove).toHaveBeenCalledWith(mockUser);
    });

    it('should throw NotFoundException if user to remove not found', async () => {
      mockUsersRepository.findOne.mockResolvedValue(null);

      await expect(usersService.remove(999))
        .rejects.toThrow(NotFoundException);
    });
  });
});