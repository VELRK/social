import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CartQueryDto {
  @IsUUID()
  customerId!: string;

  @IsOptional()
  @IsUUID()
  variantId?: string;
}

export class UpsertCartItemDto {
  @IsUUID()
  customerId!: string;

  @IsUUID()
  variantId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class CheckoutCartDto {
  @IsUUID()
  customerId!: string;

  @IsOptional()
  @IsUUID()
  shippingMethodId?: string;

  @IsOptional()
  @IsString()
  couponCode?: string;
}
