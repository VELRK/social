import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ShippingRateType, ShipmentStatus } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class QueryShippingDto extends PaginationQueryDto {
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;
}

export class CreateShippingMethodDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsEnum(ShippingRateType)
  type?: ShippingRateType;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  rate!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minOrderForFree?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  estimatedDays?: number;

  @IsOptional()
  @IsString()
  carrier?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateShippingMethodDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEnum(ShippingRateType)
  type?: ShippingRateType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  rate?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minOrderForFree?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  estimatedDays?: number;

  @IsOptional()
  @IsString()
  carrier?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateShipmentDto {
  @IsOptional()
  @IsString()
  carrier?: string;

  @IsOptional()
  @IsString()
  trackingNumber?: string;

  @IsOptional()
  @IsEnum(ShipmentStatus)
  status?: ShipmentStatus;

  @IsOptional()
  @IsString()
  eta?: string;
}
