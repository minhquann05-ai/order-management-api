
import { IsIn } from 'class-validator';
import { OrderStatus } from '../entities/order.entity';

export class UpdateOrderStatusDto {
  @IsIn([
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
  ])
  status!: OrderStatus;
}
