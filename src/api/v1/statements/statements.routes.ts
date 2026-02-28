/**
 * Statements Routes
 * API routes for monthly statements
 */

import { Router } from 'express';
import { statementsController } from './statements.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

/**
 * All routes require authentication
 */
router.use(authenticate);

/**
 * GET /api/v1/statements
 * Get list of monthly statement summaries
 */
router.get('/', (req, res) => statementsController.getStatements(req, res));

/**
 * GET /api/v1/statements/current
 * Get current month data (real-time)
 */
router.get('/current', (req, res) => statementsController.getCurrentMonth(req, res));

/**
 * GET /api/v1/statements/fee-calculator
 * Calculate fee for a given amount
 */
router.get('/fee-calculator', (req, res) => statementsController.calculateFee(req, res));

/**
 * GET /api/v1/statements/export/zip
 * Download all statements as ZIP file
 */
router.get('/export/zip', (req, res) => statementsController.exportStatementsZip(req, res));

/**
 * GET /api/v1/statements/export/csv
 * Export all statements as CSV file
 */
router.get('/export/csv', (req, res) => statementsController.exportStatementsCsv(req, res));

/**
 * GET /api/v1/statements/:year/:month
 * Get detailed statement for a specific month
 */
router.get('/:year/:month', (req, res) => statementsController.getStatement(req, res));

/**
 * GET /api/v1/statements/:year/:month/pdf
 * Download statement PDF
 */
router.get('/:year/:month/pdf', (req, res) => statementsController.downloadStatementPdf(req, res));

export const statementsRoutes: Router = router;

