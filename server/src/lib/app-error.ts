export interface AppErrorOptions {
  cause?: unknown;
  code: string;
  details?: unknown;
  expose?: boolean;
  statusCode: number;
}

export class AppError extends Error {
  readonly code: string;
  readonly details?: unknown;
  readonly expose: boolean;
  readonly statusCode: number;

  constructor(message: string, options: AppErrorOptions) {
    super(message, { cause: options.cause });
    this.name = "AppError";
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.expose = options.expose ?? options.statusCode < 500;
    this.details = options.details;
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required.") {
    super(message, {
      statusCode: 401,
      code: "AUTHENTICATION_REQUIRED"
    });
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, {
      statusCode: 403,
      code: "FORBIDDEN"
    });
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request.", details?: unknown) {
    super(message, {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      details
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found.") {
    super(message, {
      statusCode: 404,
      code: "NOT_FOUND"
    });
  }
}
