import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OffersService } from './offers.service';
import { CreateOfferDto, QueryOffersDto, UpdateOfferDto } from './dto/offer.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('offers')
@ApiBearerAuth()
@Controller('offers')
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Get()
  @RequirePermission('offers.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryOffersDto) {
    const result = await this.offers.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('offers.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.offers.findOne(user, id));
  }

  @Post()
  @RequirePermission('offers.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateOfferDto) {
    return ApiResponse.ok(await this.offers.create(user, dto), 'Offer created successfully');
  }

  @Patch(':id')
  @RequirePermission('offers.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateOfferDto) {
    return ApiResponse.ok(await this.offers.update(user, id, dto), 'Offer updated successfully');
  }

  @Delete(':id')
  @RequirePermission('offers.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.offers.remove(user, id), 'Offer deleted');
  }
}
