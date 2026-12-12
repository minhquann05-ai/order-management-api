
import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Order, OrderStatus } from './entities/order.entity';

@Injectable()
export class OrdersJobService {
  private readonly logger = new Logger(OrdersJobService.name);
  private isRunning = false;

  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
  ) {}

  @Interval(30000)
  async summarizeOrders() {
    if (this.isRunning) {
      this.logger.warn('Previous job is still running');
      return;
    }

    this.isRunning = true;

    try {
      this.logger.log('Starting order summary job...');

      const rows = await this.ordersRepository
        .createQueryBuilder('orders')
        .select('orders.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .groupBy('orders.status')
        .getRawMany<{ status: OrderStatus; count: string }>();

      const counts = new Map(
        rows.map(row => [row.status, Number(row.count)]),
      );

      const pending = counts.get(OrderStatus.PENDING) ?? 0;
      const completed = counts.get(OrderStatus.COMPLETED) ?? 0;
      const cancelled = counts.get(OrderStatus.CANCELLED) ?? 0;

      const total = pending + completed + cancelled;

      this.logger.log(
        `Total: ${total} | Pending: ${pending} | Completed: ${completed} | Cancelled: ${cancelled}`,
      );

      this.logger.log('Order summary job completed');
    } catch {
      this.logger.error('Order summary job failed');
    } finally {
      this.isRunning = false;
    }
  }
}
