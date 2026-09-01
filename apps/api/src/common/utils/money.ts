import { Prisma } from '@prisma/client';

export function money(value: Prisma.Decimal | number | string | null | undefined) {
  if (value == null) return '0.00';
  return new Prisma.Decimal(value).toFixed(2);
}

export function decimal(value: Prisma.Decimal | number | string | null | undefined) {
  return new Prisma.Decimal(value ?? 0);
}

export function roundMoney(value: Prisma.Decimal) {
  return value.toDecimalPlaces(2);
}
