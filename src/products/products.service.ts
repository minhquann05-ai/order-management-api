
import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Product } from './entities/product.entity';
import { CreateProductDto } from './dto/create-product.dto';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  private cache: Product[] | null = null;
  private cacheExpiresAt = 0;
  private readonly cacheTTL = 30000;

  constructor(
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
  ) {}

  async findAll() {
    if (this.cache !== null && Date.now() < this.cacheExpiresAt) {
      this.logger.log('CACHE HIT - Returning cached products');
      return this.cache;
    }

    this.logger.log('CACHE MISS - Querying database');

    const products = await this.productsRepository.find({
      order: { id: 'ASC' },
    });

    this.cache = products;
    this.cacheExpiresAt = Date.now() + this.cacheTTL;

    return products;
  }

  async findOne(id: number) {
    const product = await this.productsRepository.findOneBy({ id });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async create(dto: CreateProductDto) {
    const product = this.productsRepository.create(dto);
    const result = await this.productsRepository.save(product);

    this.clearCache();

    return result;
  }

  async update(id: number, dto: CreateProductDto) {
    const product = await this.findOne(id);

    Object.assign(product, dto);

    const result = await this.productsRepository.save(product);

    this.clearCache();

    return result;
  }

  async remove(id: number) {
    const product = await this.findOne(id);

    await this.productsRepository.remove(product);

    this.clearCache();
  }

  clearCache() {
    this.cache = null;
    this.cacheExpiresAt = 0;

    this.logger.log('CACHE CLEARED');
  }
}
