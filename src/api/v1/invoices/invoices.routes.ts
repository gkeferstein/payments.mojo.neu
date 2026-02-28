/**
 * Invoice Routes
 * Invoices are automatically managed based on order status
 * Manual creation is disabled - use order status updates instead
 */

import { Router } from 'express';
import { invoicesController } from './invoices.controller';
import { authenticate, authenticateApiKey } from '../../middleware';
import { validateQuery, validateParams } from '../../middleware/validation.middleware';
import {
  listInvoicesQuerySchema,
  invoiceIdParamSchema,
  invoiceOrderIdParamSchema,
  exportInvoicesQuerySchema,
  exportDatevQuerySchema,
  exportAllPdfQuerySchema,
} from './invoices.schemas';

const router: Router = Router();

// GET /api/v1/invoices - List invoices (requires Clerk authentication)
router.get('/', authenticate, validateQuery(listInvoicesQuerySchema), (req, res) =>
  invoicesController.listInvoices(req, res)
);

// GET /api/v1/invoices/export - Export invoices (API key only)
router.get('/export', authenticateApiKey, validateQuery(exportInvoicesQuerySchema), (req, res) =>
  invoicesController.exportInvoices(req, res)
);

// GET /api/v1/invoices/export/datev - Export invoices as DATEV XML (API key only)
router.get('/export/datev', authenticateApiKey, validateQuery(exportDatevQuerySchema), (req, res) =>
  invoicesController.exportDatev(req, res)
);

// GET /api/v1/invoices/export/all-pdf - Export all invoices as PDF (API key only)
router.get('/export/all-pdf', authenticateApiKey, validateQuery(exportAllPdfQuerySchema), (req, res) =>
  invoicesController.exportAllPdf(req, res)
);

// GET /api/v1/invoices/order/:orderId - Get invoices for a specific order (requires Clerk authentication)
router.get('/order/:orderId', authenticate, validateParams(invoiceOrderIdParamSchema), (req, res) =>
  invoicesController.getInvoicesByOrderId(req, res)
);

// GET /api/v1/invoices/:id/pdf - Download invoice PDF (requires Clerk authentication, must be before /:id)
router.get('/:id/pdf', authenticate, validateParams(invoiceIdParamSchema), (req, res) =>
  invoicesController.downloadInvoicePdf(req, res)
);

// GET /api/v1/invoices/:id/history - Get status history (requires Clerk authentication, must be before /:id)
router.get('/:id/history', authenticate, validateParams(invoiceIdParamSchema), (req, res) =>
  invoicesController.getInvoiceHistory(req, res)
);

// GET /api/v1/invoices/:id - Get invoice by ID (requires Clerk authentication, must be last to avoid conflicts)
router.get('/:id', authenticate, validateParams(invoiceIdParamSchema), (req, res) =>
  invoicesController.getInvoiceById(req, res)
);

// NOTE: Manual invoice creation, finalization, and status changes are disabled
// Invoices are automatically managed based on order status:
// - New order -> Draft invoice created
// - Order completed/paid -> Invoice finalized
// - Order cancelled (with existing invoice) -> Credit note created

export default router;
