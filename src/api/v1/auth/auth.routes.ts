/**
 * Auth Routes
 * Authentication endpoints for frontend
 * 
 * NOTE: Legacy API Key login has been removed. Frontend now uses Clerk authentication.
 * All endpoints require Clerk JWT authentication.
 */

import { Router } from 'express';
import { authController } from './auth.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

// GET /api/v1/auth/me - Get current user information (requires Clerk authentication)
router.get('/me', authenticate, (req, res) => authController.getMe(req, res));

export default router;
