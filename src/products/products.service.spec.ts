
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';

import { ProductsService } from './products.service';
import { Product } from './entities/product.entity';

describe('ProductsService', () => {
  let service: ProductsService;

  const mockProduct: Product = {
    id: 1,
    name: 'Laptop Dell',
    price: 15000000,
    stock: 10,
  };

  const mockRepository = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          ProductsService,
          {
            provide: getRepositoryToken(Product),
            useValue: mockRepository,
          },
        ],
      }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  // Test 1: Get all products
  it('should return all products', async () => {
    mockRepository.find.mockResolvedValue([mockProduct]);

    const result = await service.findAll();

    expect(result).toEqual([mockProduct]);
    expect(mockRepository.find).toHaveBeenCalledTimes(1);
  });

  // Test 2: Get product by ID
  it('should return a product by ID', async () => {
    mockRepository.findOneBy.mockResolvedValue(mockProduct);

    const result = await service.findOne(1);

    expect(result).toEqual(mockProduct);
    expect(mockRepository.findOneBy).toHaveBeenCalledWith({
      id: 1,
    });
  });

  // Test 3: Product not found
  it('should throw an error if product does not exist', async () => {
    mockRepository.findOneBy.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(
      NotFoundException,
    );
  });

  // Test 4: Create product
  it('should create a new product', async () => {
    const dto = {
      name: 'Laptop Dell',
      price: 15000000,
      stock: 10,
    };

    mockRepository.create.mockReturnValue(dto);
    mockRepository.save.mockResolvedValue(mockProduct);

    const result = await service.create(dto);

    expect(result).toEqual(mockProduct);
    expect(mockRepository.save).toHaveBeenCalledWith(dto);
  });

  // Test 5: Cache hit
  it('should return cached products on repeated requests', async () => {
    mockRepository.find.mockResolvedValue([mockProduct]);

    const firstResult = await service.findAll();
    const secondResult = await service.findAll();

    expect(firstResult).toEqual(secondResult);
    expect(mockRepository.find).toHaveBeenCalledTimes(1);
  });

  // Test 6: Cache invalidation
  it('should clear cache after creating a product', async () => {
    const newProduct: Product = {
      id: 2,
      name: 'Mouse Logitech',
      price: 350000,
      stock: 30,
    };

    const dto = {
      name: newProduct.name,
      price: newProduct.price,
      stock: newProduct.stock,
    };

    mockRepository.find
      .mockResolvedValueOnce([mockProduct])
      .mockResolvedValueOnce([mockProduct, newProduct]);

    mockRepository.create.mockReturnValue(dto);
    mockRepository.save.mockResolvedValue(newProduct);

    await service.findAll();
    await service.create(dto);

    const result = await service.findAll();

    expect(result).toEqual([mockProduct, newProduct]);
    expect(mockRepository.find).toHaveBeenCalledTimes(2);
  });
});
