import { NextResponse } from 'next/server';

/**
 * Health Check Endpoint
 * 
 * Returns 200 OK with JSON response indicating the service is healthy.
 * This endpoint is used by deployment pipelines and monitoring tools.
 * 
 * @route GET /api/health
 */
export async function GET() {
  return NextResponse.json(
    {
      status: 'healthy',
      service: 'payments.mojo.frontend',
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
