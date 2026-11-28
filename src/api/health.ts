import type { ApiClient } from './client';

/**
 * Connectivity probe against `GET /api/health` (audit 07 §4). The only backend call the
 * foundation provides; it carries no business data. Returns false on any failure.
 */
export async function checkHealth(client: ApiClient): Promise<boolean> {
  try {
    const response = await client.http.get('/api/health', { timeout: 5_000 });
    return response.status >= 200 && response.status < 300;
  } catch {
    return false;
  }
}
