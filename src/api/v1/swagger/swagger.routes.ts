/**
 * Swagger/OpenAPI Routes
 * Serves API documentation at /api-docs
 */

import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger.config';
import { authenticate } from '../../middleware';

const router: Router = Router();

// Swagger UI (requires authentication in production)
if (process.env.NODE_ENV === 'production') {
  router.use('/api-docs', authenticate, swaggerUi.serve, swaggerUi.setup(swaggerSpec));
} else {
  // In development, allow unauthenticated access
  router.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}

// OpenAPI JSON spec
router.get('/api-docs.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

export default router;

