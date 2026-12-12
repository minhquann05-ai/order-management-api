
/// <reference types="jest" />

import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { hash, compare } from 'bcryptjs';

import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

describe('AuthService', () => {
  let service: AuthService;
  let module: TestingModule;

  const password = 'Demo@123456';

  const mockUser = {
    id: 1,
    name: 'Minh Quan',
    email: 'quan@example.com',
    passwordHash: '',
  };

  const mockUsersService = {
    create: jest.fn(),
    findByEmail: jest.fn(),
    findById: jest.fn(),
  };

  const mockJwtService = {
    signAsync: jest.fn(),
  };

  beforeAll(async () => {
    mockUser.passwordHash = await hash(password, 4);
  });

  beforeEach(async () => {
    jest.resetAllMocks();

    module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(async () => {
    await module.close();
  });

  // Test 1: Register
  it('should register a new user', async () => {
    mockUsersService.create.mockResolvedValue(mockUser);

    const result = await service.register({
      name: 'Minh Quan',
      email: 'quan@example.com',
      password,
    });

    expect(result).toEqual({
      id: 1,
      name: 'Minh Quan',
      email: 'quan@example.com',
    });

    const savedHash =
      mockUsersService.create.mock.calls[0][2] as string;

    expect(savedHash).not.toBe(password);
    expect(await compare(password, savedHash)).toBe(true);
  });

  // Test 2: Login successfully
  it('should return a JWT when login is valid', async () => {
    mockUsersService.findByEmail.mockResolvedValue(mockUser);
    mockJwtService.signAsync.mockResolvedValue('mock-jwt-token');

    const result = await service.login({
      email: 'quan@example.com',
      password,
    });

    expect(result).toEqual({
      access_token: 'mock-jwt-token',
    });

    expect(mockJwtService.signAsync).toHaveBeenCalledWith({
      sub: 1,
      email: 'quan@example.com',
    });
  });

  // Test 3: Invalid password
  it('should reject login with invalid password', async () => {
    mockUsersService.findByEmail.mockResolvedValue(mockUser);

    await expect(
      service.login({
        email: 'quan@example.com',
        password: 'WrongPassword',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(mockJwtService.signAsync).not.toHaveBeenCalled();
  });

  // Test 4: Get user profile
  it('should return user profile without password', async () => {
    mockUsersService.findById.mockResolvedValue(mockUser);

    const result = await service.getProfile(1);

    expect(result).toEqual({
      id: 1,
      name: 'Minh Quan',
      email: 'quan@example.com',
    });

    expect(result).not.toHaveProperty('passwordHash');
  });
});
