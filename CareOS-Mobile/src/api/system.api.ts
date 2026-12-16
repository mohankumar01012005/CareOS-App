import { apiRequestRaw } from './client';

export type HealthStatus = {
  success: boolean;
  status: string;
  database: 'connected' | 'disconnected';
  timestamp: string;
};

/** GET /api/health — public, used to check the app can reach the backend. */
export async function getServerHealth(): Promise<HealthStatus> {
  // /api/health returns its fields at the top level (no `data` wrapper).
  const res = await apiRequestRaw<never>('/api/health', { auth: false });
  return res as unknown as HealthStatus;
}
