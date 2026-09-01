export class ApiResponse {
  static ok<T>(data: T, message = 'OK') {
    return { success: true as const, message, data };
  }

  static paginated<T>(
    items: T[],
    total: number,
    page: number,
    pageSize: number,
    message = 'OK',
  ) {
    return {
      success: true as const,
      message,
      data: {
        items,
        meta: {
          total,
          page,
          pageSize,
          pageCount: Math.ceil(total / pageSize) || 0,
        },
      },
    };
  }
}
