/**
 * Error de aplicación con un mensaje seguro para exponer al cliente.
 *
 * `safeMessage` es lo único que se devuelve al usuario; los detalles internos
 * (causa, stack) quedan solo del lado del servidor y nunca se envían.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly safeMessage: string;

  constructor(safeMessage: string, statusCode = 400) {
    super(safeMessage);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.safeMessage = safeMessage;
  }
}
