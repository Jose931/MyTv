import type { ErrorType } from './errorlog';

/** Error de la app con su tipo (data-model: ErrorType). */
export class AppError extends Error {
  type: ErrorType;
  /** Parámetros del mensaje, p. ej. { fecha } en account_expired. */
  params: Record<string, string | number>;
  constructor(type: ErrorType, params?: Record<string, string | number>) {
    super(type);
    this.type = type;
    this.params = params || {};
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
