/**
 * Invoice Templates Routes
 * Defines routes for invoice template endpoints
 */

import { Router } from 'express';
import { invoiceTemplatesController } from './invoice-templates.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

// All template routes require authentication (supports both Clerk JWT and API keys)
router.use(authenticate);

// GET /api/v1/invoice-templates - List templates
router.get('/', (req, res) => invoiceTemplatesController.listTemplates(req, res));

// GET /api/v1/invoice-templates/default/:type - Get default template
router.get('/default/:type', (req, res) => invoiceTemplatesController.getDefaultTemplate(req, res));

// GET /api/v1/invoice-templates/:id - Get template by ID
router.get('/:id', (req, res) => invoiceTemplatesController.getTemplateById(req, res));

// POST /api/v1/invoice-templates - Create template
router.post('/', (req, res) => invoiceTemplatesController.createTemplate(req, res));

// PUT /api/v1/invoice-templates/:id - Update template
router.put('/:id', (req, res) => invoiceTemplatesController.updateTemplate(req, res));

// DELETE /api/v1/invoice-templates/:id - Delete template
router.delete('/:id', (req, res) => invoiceTemplatesController.deleteTemplate(req, res));

// POST /api/v1/invoice-templates/:id/preview - Preview template
router.post('/:id/preview', (req, res) => invoiceTemplatesController.previewTemplate(req, res));

export default router;
