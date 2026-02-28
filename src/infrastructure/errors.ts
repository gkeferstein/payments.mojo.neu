/**
 * Consolidated Error System
 * KISS: Eine Datei für alle Error-Typen, Codes und Messages
 * 
 * Ersetzt: app-error.ts, validation-error.ts, not-found-error.ts, 
 *          business-logic-error.ts, unauthorized-error.ts, forbidden-error.ts,
 *          internal-server-error.ts, configuration-error.ts, error-codes.ts
 */

// ============================================================================
// ERROR CODES (Single Source of Truth)
// ============================================================================

export enum ErrorCode {
  // Generic
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  INVALID_STATUS_TRANSITION = 'INVALID_STATUS_TRANSITION',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',

  // Orders
  ORDER_NOT_FOUND = 'ORDER_NOT_FOUND',
  ORDER_CREATION_FAILED = 'ORDER_CREATION_FAILED',
  ORDER_UPDATE_FAILED = 'ORDER_UPDATE_FAILED',
  ORDER_GET_FAILED = 'ORDER_GET_FAILED',
  ORDER_LIST_FAILED = 'ORDER_LIST_FAILED',
  ORDER_HISTORY_GET_FAILED = 'ORDER_HISTORY_GET_FAILED',
  ORDER_SOURCE_REQUIRED = 'ORDER_SOURCE_REQUIRED',
  SOURCE_ORDER_ID_REQUIRED = 'SOURCE_ORDER_ID_REQUIRED',
  ORDER_ITEMS_REQUIRED = 'ORDER_ITEMS_REQUIRED',
  ORDER_ITEM_NAME_REQUIRED = 'ORDER_ITEM_NAME_REQUIRED',
  ORDER_ITEM_QUANTITY_INVALID = 'ORDER_ITEM_QUANTITY_INVALID',
  ORDER_ITEM_PRICE_INVALID = 'ORDER_ITEM_PRICE_INVALID',
  ORDER_SHIPPING_TOTAL_INVALID = 'ORDER_SHIPPING_TOTAL_INVALID',
  ORDER_DISCOUNT_TOTAL_INVALID = 'ORDER_DISCOUNT_TOTAL_INVALID',

  // Payments
  PAYMENT_NOT_FOUND = 'PAYMENT_NOT_FOUND',
  PAYMENT_CREATION_FAILED = 'PAYMENT_CREATION_FAILED',
  PAYMENT_UPDATE_FAILED = 'PAYMENT_UPDATE_FAILED',
  PAYMENT_GET_FAILED = 'PAYMENT_GET_FAILED',
  PAYMENT_LIST_FAILED = 'PAYMENTS_LIST_FAILED',
  PAYMENT_HISTORY_GET_FAILED = 'PAYMENT_HISTORY_GET_FAILED',
  PAYMENT_ORDER_NOT_FOUND = 'PAYMENT_ORDER_NOT_FOUND',
  PAYMENT_AMOUNT_INVALID = 'PAYMENT_AMOUNT_INVALID',
  PAYMENT_PROVIDER_REQUIRED = 'PAYMENT_PROVIDER_REQUIRED',
  PAYMENT_ORDER_ID_REQUIRED = 'PAYMENT_ORDER_ID_REQUIRED',
  PAYMENT_PROVIDER_NOT_SUPPORTED = 'PAYMENT_PROVIDER_NOT_SUPPORTED',
  STRIPE_SECRET_KEY_NOT_SET = 'STRIPE_SECRET_KEY_NOT_SET',
  STRIPE_PUBLISHABLE_KEY_NOT_SET = 'STRIPE_PUBLISHABLE_KEY_NOT_SET',

  // Checkout
  CHECKOUT_NOT_FOUND = 'CHECKOUT_NOT_FOUND',
  CHECKOUT_CREATION_FAILED = 'CHECKOUT_CREATION_FAILED',

  // Webhooks
  INVALID_WEBHOOK_SIGNATURE = 'INVALID_WEBHOOK_SIGNATURE',
  WEBHOOK_PROCESSING_FAILED = 'WEBHOOK_PROCESSING_FAILED',
  WEBHOOK_SIMULATION_ONLY_IN_SANDBOX = 'WEBHOOK_SIMULATION_ONLY_IN_SANDBOX',
  WEBHOOK_EVENT_TYPE_UNSUPPORTED = 'WEBHOOK_EVENT_TYPE_UNSUPPORTED',
  WEBHOOK_PAYMENT_NO_PROVIDER_REFERENCE = 'WEBHOOK_PAYMENT_NO_PROVIDER_REFERENCE',

  // Invoices
  INVOICE_NOT_FOUND = 'INVOICE_NOT_FOUND',
  INVOICE_CREATION_FAILED = 'INVOICE_CREATION_FAILED',
  INVOICE_UPDATE_FAILED = 'INVOICE_UPDATE_FAILED',
  INVOICE_FINALIZATION_FAILED = 'INVOICE_FINALIZATION_FAILED',
  INVOICE_VOID_FAILED = 'INVOICE_VOID_FAILED',
  INVOICE_ORDER_NOT_FOUND = 'INVOICE_ORDER_NOT_FOUND',
  INVOICE_NOT_ISSUED = 'INVOICE_NOT_ISSUED',
  INVOICE_PDF_GENERATION_FAILED = 'INVOICE_PDF_GENERATION_FAILED',
  INVOICE_TEMPLATE_NOT_FOUND = 'INVOICE_TEMPLATE_NOT_FOUND',
  INVOICE_TEMPLATE_VALIDATION_FAILED = 'INVOICE_TEMPLATE_VALIDATION_FAILED',
  INVOICE_TEMPLATE_RENDER_FAILED = 'INVOICE_TEMPLATE_RENDER_FAILED',

  // Customers
  CUSTOMER_EMAIL_REQUIRED = 'CUSTOMER_EMAIL_REQUIRED',
  CUSTOMER_UPDATE_FAILED = 'CUSTOMER_UPDATE_FAILED',

  // Providers
  PROVIDER_NOT_FOUND = 'PROVIDER_NOT_FOUND',
  PROVIDER_ALREADY_EXISTS = 'PROVIDER_ALREADY_EXISTS',
  PROVIDER_UPDATE_FAILED = 'PROVIDER_UPDATE_FAILED',
  PROVIDER_TYPE_UNKNOWN = 'PROVIDER_TYPE_UNKNOWN',

  // PDF
  PDF_PATH_INVALID = 'PDF_PATH_INVALID',
  PDF_FILENAME_INVALID = 'PDF_FILENAME_INVALID',

  // Tenants
  TENANT_NOT_FOUND = 'TENANT_NOT_FOUND',
  TENANT_CREATION_FAILED = 'TENANT_CREATION_FAILED',
  TENANT_UPDATE_FAILED = 'TENANT_UPDATE_FAILED',
  TENANT_NAME_REQUIRED = 'TENANT_NAME_REQUIRED',
  TENANT_NAME_TOO_LONG = 'TENANT_NAME_TOO_LONG',
  TENANT_PLATFORM_FEE_INVALID = 'TENANT_PLATFORM_FEE_INVALID',
  TENANT_STRIPE_ACCOUNT_NOT_FOUND = 'TENANT_STRIPE_ACCOUNT_NOT_FOUND',
  TENANT_ONBOARDING_FAILED = 'TENANT_ONBOARDING_FAILED',
  TENANT_NOT_ACTIVE = 'TENANT_NOT_ACTIVE',
  STRIPE_ACCOUNT_NOT_CONNECTED = 'STRIPE_ACCOUNT_NOT_CONNECTED',

  // Tax Settings
  TAX_SETTINGS_NOT_FOUND = 'TAX_SETTINGS_NOT_FOUND',
  TAX_SETTINGS_CREATION_FAILED = 'TAX_SETTINGS_CREATION_FAILED',
  TAX_SETTINGS_UPDATE_FAILED = 'TAX_SETTINGS_UPDATE_FAILED',
  TAX_SETTINGS_INVALID_INPUT = 'TAX_SETTINGS_INVALID_INPUT',
  TAX_SETTINGS_ALREADY_EXISTS = 'TAX_SETTINGS_ALREADY_EXISTS',
}

// ============================================================================
// ERROR MESSAGES (German user-facing messages)
// ============================================================================

export const ErrorMessages: Record<ErrorCode, string> = {
  // Generic
  [ErrorCode.VALIDATION_ERROR]: 'Die eingegebenen Daten sind ungültig.',
  [ErrorCode.NOT_FOUND]: 'Die angeforderte Ressource wurde nicht gefunden.',
  [ErrorCode.UNAUTHORIZED]: 'Bitte melden Sie sich an.',
  [ErrorCode.FORBIDDEN]: 'Sie haben keine Berechtigung für diese Aktion.',
  [ErrorCode.INTERNAL_ERROR]: 'Ein interner Fehler ist aufgetreten.',
  [ErrorCode.CONFIGURATION_ERROR]: 'Konfigurationsfehler. Bitte kontaktieren Sie den Administrator.',
  [ErrorCode.DATABASE_ERROR]: 'Datenbankfehler. Bitte versuchen Sie es später erneut.',
  [ErrorCode.INVALID_STATUS_TRANSITION]: 'Der Status-Übergang ist nicht erlaubt.',
  [ErrorCode.RESOURCE_NOT_FOUND]: 'Die angeforderte Ressource wurde nicht gefunden.',

  // Orders
  [ErrorCode.ORDER_NOT_FOUND]: 'Bestellung nicht gefunden.',
  [ErrorCode.ORDER_CREATION_FAILED]: 'Bestellung konnte nicht erstellt werden.',
  [ErrorCode.ORDER_UPDATE_FAILED]: 'Bestellung konnte nicht aktualisiert werden.',
  [ErrorCode.ORDER_GET_FAILED]: 'Bestellung konnte nicht abgerufen werden.',
  [ErrorCode.ORDER_LIST_FAILED]: 'Bestellungen konnten nicht abgerufen werden.',
  [ErrorCode.ORDER_HISTORY_GET_FAILED]: 'Bestellhistorie nicht verfügbar.',
  [ErrorCode.ORDER_SOURCE_REQUIRED]: 'Bestellquelle ist erforderlich.',
  [ErrorCode.SOURCE_ORDER_ID_REQUIRED]: 'Quell-Bestellnummer ist erforderlich.',
  [ErrorCode.ORDER_ITEMS_REQUIRED]: 'Mindestens ein Artikel erforderlich.',
  [ErrorCode.ORDER_ITEM_NAME_REQUIRED]: 'Artikelname ist erforderlich.',
  [ErrorCode.ORDER_ITEM_QUANTITY_INVALID]: 'Artikelmenge muss größer als 0 sein.',
  [ErrorCode.ORDER_ITEM_PRICE_INVALID]: 'Artikelpreis darf nicht negativ sein.',
  [ErrorCode.ORDER_SHIPPING_TOTAL_INVALID]: 'Versandkosten dürfen nicht negativ sein.',
  [ErrorCode.ORDER_DISCOUNT_TOTAL_INVALID]: 'Rabatt darf nicht negativ sein.',

  // Payments
  [ErrorCode.PAYMENT_NOT_FOUND]: 'Zahlung nicht gefunden.',
  [ErrorCode.PAYMENT_CREATION_FAILED]: 'Zahlung konnte nicht erstellt werden.',
  [ErrorCode.PAYMENT_UPDATE_FAILED]: 'Zahlung konnte nicht aktualisiert werden.',
  [ErrorCode.PAYMENT_GET_FAILED]: 'Zahlung konnte nicht abgerufen werden.',
  [ErrorCode.PAYMENT_LIST_FAILED]: 'Zahlungen konnten nicht abgerufen werden.',
  [ErrorCode.PAYMENT_HISTORY_GET_FAILED]: 'Zahlungshistorie nicht verfügbar.',
  [ErrorCode.PAYMENT_ORDER_NOT_FOUND]: 'Zugehörige Bestellung nicht gefunden.',
  [ErrorCode.PAYMENT_AMOUNT_INVALID]: 'Zahlungsbetrag muss größer als 0 sein.',
  [ErrorCode.PAYMENT_PROVIDER_REQUIRED]: 'Zahlungsanbieter ist erforderlich.',
  [ErrorCode.PAYMENT_ORDER_ID_REQUIRED]: 'Bestellnummer ist erforderlich.',
  [ErrorCode.PAYMENT_PROVIDER_NOT_SUPPORTED]: 'Zahlungsanbieter wird nicht unterstützt.',
  [ErrorCode.STRIPE_SECRET_KEY_NOT_SET]: 'Stripe-Konfiguration unvollständig.',
  [ErrorCode.STRIPE_PUBLISHABLE_KEY_NOT_SET]: 'Stripe-Konfiguration unvollständig.',

  // Checkout
  [ErrorCode.CHECKOUT_NOT_FOUND]: 'Checkout nicht gefunden.',
  [ErrorCode.CHECKOUT_CREATION_FAILED]: 'Checkout konnte nicht erstellt werden.',

  // Webhooks
  [ErrorCode.INVALID_WEBHOOK_SIGNATURE]: 'Ungültige Webhook-Signatur.',
  [ErrorCode.WEBHOOK_PROCESSING_FAILED]: 'Webhook-Verarbeitung fehlgeschlagen.',
  [ErrorCode.WEBHOOK_SIMULATION_ONLY_IN_SANDBOX]: 'Webhook-Simulation nur im Sandbox-Modus.',
  [ErrorCode.WEBHOOK_EVENT_TYPE_UNSUPPORTED]: 'Webhook-Event-Typ nicht unterstützt.',
  [ErrorCode.WEBHOOK_PAYMENT_NO_PROVIDER_REFERENCE]: 'Zahlung hat keine Provider-Referenz.',

  // Invoices
  [ErrorCode.INVOICE_NOT_FOUND]: 'Rechnung nicht gefunden.',
  [ErrorCode.INVOICE_CREATION_FAILED]: 'Rechnung konnte nicht erstellt werden.',
  [ErrorCode.INVOICE_UPDATE_FAILED]: 'Rechnung konnte nicht aktualisiert werden.',
  [ErrorCode.INVOICE_FINALIZATION_FAILED]: 'Rechnung konnte nicht finalisiert werden.',
  [ErrorCode.INVOICE_VOID_FAILED]: 'Rechnung konnte nicht storniert werden.',
  [ErrorCode.INVOICE_ORDER_NOT_FOUND]: 'Zugehörige Bestellung nicht gefunden.',
  [ErrorCode.INVOICE_NOT_ISSUED]: 'Rechnung muss zuerst ausgestellt werden.',
  [ErrorCode.INVOICE_PDF_GENERATION_FAILED]: 'PDF-Generierung fehlgeschlagen.',
  [ErrorCode.INVOICE_TEMPLATE_NOT_FOUND]: 'Rechnungsvorlage nicht gefunden.',
  [ErrorCode.INVOICE_TEMPLATE_VALIDATION_FAILED]: 'Rechnungsvorlage ungültig.',
  [ErrorCode.INVOICE_TEMPLATE_RENDER_FAILED]: 'Rechnungsvorlage konnte nicht gerendert werden.',

  // Customers
  [ErrorCode.CUSTOMER_EMAIL_REQUIRED]: 'E-Mail-Adresse ist erforderlich.',
  [ErrorCode.CUSTOMER_UPDATE_FAILED]: 'Kunde konnte nicht aktualisiert werden.',

  // Providers
  [ErrorCode.PROVIDER_NOT_FOUND]: 'Zahlungsanbieter nicht gefunden.',
  [ErrorCode.PROVIDER_ALREADY_EXISTS]: 'Zahlungsanbieter existiert bereits.',
  [ErrorCode.PROVIDER_UPDATE_FAILED]: 'Zahlungsanbieter konnte nicht aktualisiert werden.',
  [ErrorCode.PROVIDER_TYPE_UNKNOWN]: 'Unbekannter Zahlungsanbieter-Typ.',

  // PDF
  [ErrorCode.PDF_PATH_INVALID]: 'Ungültiger PDF-Pfad.',
  [ErrorCode.PDF_FILENAME_INVALID]: 'Ungültiger PDF-Dateiname.',

  // Tenants
  [ErrorCode.TENANT_NOT_FOUND]: 'Händler nicht gefunden.',
  [ErrorCode.TENANT_CREATION_FAILED]: 'Händler konnte nicht erstellt werden.',
  [ErrorCode.TENANT_UPDATE_FAILED]: 'Händler konnte nicht aktualisiert werden.',
  [ErrorCode.TENANT_NAME_REQUIRED]: 'Händlername ist erforderlich.',
  [ErrorCode.TENANT_NAME_TOO_LONG]: 'Händlername ist zu lang (max. 255 Zeichen).',
  [ErrorCode.TENANT_PLATFORM_FEE_INVALID]: 'Plattformgebühr muss zwischen 0 und 100% liegen.',
  [ErrorCode.TENANT_STRIPE_ACCOUNT_NOT_FOUND]: 'Stripe-Konto nicht gefunden.',
  [ErrorCode.TENANT_ONBOARDING_FAILED]: 'Onboarding fehlgeschlagen.',
  [ErrorCode.TENANT_NOT_ACTIVE]: 'Händler ist nicht aktiv.',
  [ErrorCode.STRIPE_ACCOUNT_NOT_CONNECTED]: 'Bitte verbinde zuerst deinen Stripe-Account.',

  // Tax Settings
  [ErrorCode.TAX_SETTINGS_NOT_FOUND]: 'Steuereinstellungen nicht gefunden.',
  [ErrorCode.TAX_SETTINGS_CREATION_FAILED]: 'Steuereinstellungen konnten nicht erstellt werden.',
  [ErrorCode.TAX_SETTINGS_UPDATE_FAILED]: 'Steuereinstellungen konnten nicht aktualisiert werden.',
  [ErrorCode.TAX_SETTINGS_INVALID_INPUT]: 'Ungültige Steuereinstellungen.',
  [ErrorCode.TAX_SETTINGS_ALREADY_EXISTS]: 'Steuereinstellungen existieren bereits.',
};

// ============================================================================
// BASE ERROR CLASS
// ============================================================================

export interface ErrorDetails {
  [key: string]: any;
}

export class AppError extends Error {
  public readonly code: ErrorCode | string;
  public readonly statusCode: number;
  public readonly userMessage: string;
  public readonly details?: ErrorDetails;
  public readonly isOperational: boolean = true;

  constructor(
    code: ErrorCode | string,
    statusCode: number = 400,
    userMessage?: string,
    details?: ErrorDetails
  ) {
    const message = userMessage || ErrorMessages[code as ErrorCode] || 'An error occurred';
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.userMessage = message;
    this.details = details;
    
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  toJSON() {
    return {
      code: this.code,
      message: this.userMessage,
      ...(this.details && { details: this.details }),
    };
  }

  // ============================================================================
  // STATIC FACTORY METHODS (KISS: Einfache Erstellung)
  // ============================================================================

  static validation(message?: string, details?: ErrorDetails): AppError {
    return new AppError(ErrorCode.VALIDATION_ERROR, 400, message, details);
  }

  static notFound(resource: string, id?: string): AppError {
    const msg = id ? `${resource} ${id} not found` : `${resource} not found`;
    return new AppError(ErrorCode.NOT_FOUND, 404, msg);
  }

  static unauthorized(message?: string): AppError {
    return new AppError(ErrorCode.UNAUTHORIZED, 401, message);
  }

  static forbidden(message?: string): AppError {
    return new AppError(ErrorCode.FORBIDDEN, 403, message);
  }

  static internal(message?: string): AppError {
    return new AppError(ErrorCode.INTERNAL_ERROR, 500, message);
  }

  static badRequest(code: ErrorCode, details?: ErrorDetails): AppError {
    return new AppError(code, 400, undefined, details);
  }

  static conflict(message: string): AppError {
    return new AppError('CONFLICT', 409, message);
  }
}

// ============================================================================
// LEGACY EXPORTS (Backwards Compatibility)
// ============================================================================

/** @deprecated Use AppError.validation() instead */
export class ValidationError extends AppError {
  constructor(code: string, message: string, userMessage?: string, details?: ErrorDetails) {
    super(code as ErrorCode, 400, userMessage || message, details);
    this.name = 'ValidationError';
  }
}

/** @deprecated Use AppError.notFound() instead */
export class NotFoundError extends AppError {
  constructor(code: string, message: string, userMessage?: string, details?: ErrorDetails) {
    super(code as ErrorCode, 404, userMessage || message, details);
    this.name = 'NotFoundError';
  }
}

/** @deprecated Use AppError.badRequest() instead */
export class BusinessLogicError extends AppError {
  constructor(code: string, message: string, userMessage?: string, details?: ErrorDetails, statusCode: number = 400) {
    super(code as ErrorCode, statusCode, userMessage || message, details);
    this.name = 'BusinessLogicError';
  }
}

/** @deprecated Use AppError.unauthorized() instead */
export class UnauthorizedError extends AppError {
  constructor(code: string, message: string, userMessage?: string, details?: ErrorDetails) {
    super(code as ErrorCode, 401, userMessage || message, details);
    this.name = 'UnauthorizedError';
  }
}

/** @deprecated Use AppError.forbidden() instead */
export class ForbiddenError extends AppError {
  constructor(code: string, message: string, userMessage?: string, details?: ErrorDetails) {
    super(code as ErrorCode, 403, userMessage || message, details);
    this.name = 'ForbiddenError';
  }
}

/** @deprecated Use AppError.internal() instead */
export class InternalServerError extends AppError {
  constructor(code: string, message: string, userMessage?: string, details?: ErrorDetails) {
    super(code as ErrorCode, 500, userMessage || message, details);
    this.name = 'InternalServerError';
  }
}

/** @deprecated Use AppError with ErrorCode.CONFIGURATION_ERROR instead */
export class ConfigurationError extends AppError {
  constructor(code: string, message: string, userMessage?: string, details?: ErrorDetails) {
    super(code as ErrorCode, 500, userMessage || message, details);
    this.name = 'ConfigurationError';
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

export function getUserMessage(code: ErrorCode, defaultMessage?: string): string {
  return ErrorMessages[code] || defaultMessage || 'Ein Fehler ist aufgetreten.';
}
