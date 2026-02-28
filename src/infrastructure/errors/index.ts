/**
 * Error Infrastructure
 * KISS: Re-export from consolidated errors.ts
 */

export {
  // Main class
  AppError,
  ErrorDetails,
  
  // Error codes and messages
  ErrorCode,
  ErrorMessages,
  getUserMessage,
  
  // Legacy classes (deprecated but backwards compatible)
  ValidationError,
  NotFoundError,
  BusinessLogicError,
  UnauthorizedError,
  ForbiddenError,
  InternalServerError,
  ConfigurationError,
} from '../errors';
