import type { APIGatewayProxyResult } from 'aws-lambda';

/**
 * GET /v1/health (no API key required).
 *
 * Proves that API Gateway → Lambda works. It deliberately touches nothing else
 * (no DynamoDB, no Google), so if this fails, the problem is the wiring, not the logic.
 */
export async function handler(): Promise<APIGatewayProxyResult> {
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'ok' }),
  };
}
