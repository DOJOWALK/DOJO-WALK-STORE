export type ApiError = { code: string; message: string; details?: unknown };
export type ApiResponse<T> = { data: T; requestId: string };
export type ApiErrorResponse = { error: ApiError; requestId: string };
