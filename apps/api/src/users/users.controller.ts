import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserStatus } from '@prisma/client';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermission('users.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryUsersDto) {
    const result = await this.users.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('users.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.users.findOne(user, id));
  }

  @Post()
  @RequirePermission('users.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateUserDto) {
    return ApiResponse.ok(await this.users.create(user, dto), 'User created successfully');
  }

  @Patch(':id')
  @RequirePermission('users.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return ApiResponse.ok(await this.users.update(user, id, dto), 'User updated successfully');
  }

  @Patch(':id/activate')
  @RequirePermission('users.activate')
  async activate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.users.setStatus(user, id, UserStatus.ACTIVE), 'User activated');
  }

  @Patch(':id/deactivate')
  @RequirePermission('users.deactivate')
  async deactivate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(
      await this.users.setStatus(user, id, UserStatus.INACTIVE),
      'User deactivated',
    );
  }

  @Delete(':id')
  @RequirePermission('users.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.users.remove(user, id), 'User deleted');
  }
}
