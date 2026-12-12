
import { IsInt, Min, Max } from 'class-validator';

export class CreateOrderItemDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  productId!: number;

  @IsInt()
  @Min(1)
  @Max(1000)
  quantity!: number;
}
