
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';

import { DataSource } from 'typeorm';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';

import { Order, OrderStatus } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { Product } from '../products/entities/product.entity';
import { User } from '../users/entities/user.entity';

import { CreateOrderDto } from './dto/create-order.dto';
import { ProductsService } from '../products/products.service';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly productsService: ProductsService,
  ) {}

  async create(userId: number, dto: CreateOrderDto) {
    const productIds = dto.items.map(item => item.productId);

    if (new Set(productIds).size !== productIds.length) {
      throw new BadRequestException('Duplicate products');
    }

    const result = await this.dataSource.transaction(
      async manager => {
        const user = await manager.findOneBy(User, {
          id: userId,
        });

        if (!user) {
          throw new UnauthorizedException('User not found');
        }

        let totalAmount = 0;
        const orderItems: OrderItem[] = [];

        const items = [...dto.items].sort(
          (a, b) => a.productId - b.productId,
        );

        for (const item of items) {
          const product = await manager.findOne(Product, {
            where: { id: item.productId },
            lock: { mode: 'pessimistic_write' },
          });

          if (!product) {
            throw new NotFoundException(
              `Product ${item.productId} not found`,
            );
          }

          if (product.stock < item.quantity) {
            throw new BadRequestException(
              `Insufficient stock for ${product.name}`,
            );
          }

          const subtotal = product.price * item.quantity;
          totalAmount += subtotal;

          if (totalAmount > 2147483647) {
            throw new BadRequestException(
              'Order amount exceeds allowed limit',
            );
          }

          product.stock -= item.quantity;
          await manager.save(Product, product);

          const orderItem = manager.create(OrderItem, {
            productId: product.id,
            quantity: item.quantity,
            unitPrice: product.price,
            subtotal,
          });

          orderItems.push(orderItem);
        }

        const order = manager.create(Order, {
          userId,
          totalAmount,
          status: OrderStatus.PENDING,
        });

        const savedOrder = await manager.save(Order, order);

        for (const item of orderItems) {
          item.orderId = savedOrder.id;
        }

        const savedItems = await manager.save(
          OrderItem,
          orderItems,
        );

        return {
          ...savedOrder,
          items: savedItems,
        };
      },
    );

    this.productsService.clearCache();

    return result;
  }

  async findAll(userId: number) {
    return this.dataSource.getRepository(Order).find({
      where: { userId },
      relations: { items: true },
      order: { id: 'DESC' },
    });
  }

  async findOne(userId: number, id: number) {
    const order = await this.dataSource
      .getRepository(Order)
      .findOne({
        where: { id, userId },
        relations: { items: true },
      });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }


async updateStatus(
  userId: number,
  id: number,
  dto: UpdateOrderStatusDto,
) {
  const result = await this.dataSource.transaction(
    async manager => {
      const order = await manager.findOne(Order, {
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException(
          'Only pending orders can be updated',
        );
      }

      if (
        dto.status !== OrderStatus.COMPLETED &&
        dto.status !== OrderStatus.CANCELLED
      ) {
        throw new BadRequestException('Invalid status');
      }

      const items = await manager.find(OrderItem, {
        where: { orderId: id },
        order: { productId: 'ASC' },
      });

      if (dto.status === OrderStatus.CANCELLED) {
        for (const item of items) {
          const product = await manager.findOne(Product, {
            where: { id: item.productId },
            lock: { mode: 'pessimistic_write' },
          });

          if (!product) {
            throw new NotFoundException('Product not found');
          }

          if (product.stock + item.quantity > 2147483647) {
            throw new BadRequestException(
              'Stock exceeds allowed limit',
            );
          }

          product.stock += item.quantity;

          await manager.save(Product, product);
        }
      }

      order.status = dto.status;

      const savedOrder = await manager.save(Order, order);

      return {
        ...savedOrder,
        items,
      };
    },
  );

  if (dto.status === OrderStatus.CANCELLED) {
    this.productsService.clearCache();
  }

  return result;
}

}
