import { IsDateString, IsOptional } from 'class-validator';

export class QueryReportsDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
