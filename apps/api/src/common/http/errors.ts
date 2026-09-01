import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

export function notFound(message: string): never {
  throw new NotFoundException({ message, error_code: 'NOT_FOUND' });
}

export function conflict(message: string): never {
  throw new ConflictException({ message, error_code: 'CONFLICT' });
}

export function invalid(message: string): never {
  throw new BadRequestException({ message, error_code: 'VALIDATION_ERROR' });
}
