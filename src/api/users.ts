import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/** Users (DSA-Web `server/routes/users.ts`): team logins, activation and deletion. */

export const UserSchema = z.object({
  id: z.number(),
  email: z.string(),
  full_name: z.string(),
  role: z.string(),
  is_active: z.union([z.number(), z.boolean()]).nullish(),
  created_at: z.string().nullish(),
});
export type AppUser = z.infer<typeof UserSchema>;

export async function listUsers(client: ApiClient = getApiClient()): Promise<AppUser[]> {
  const response = await client.http.get('/api/users');
  return z.object({ users: z.array(UserSchema) }).parse(response.data).users;
}

export async function createUser(
  body: { full_name: string; email: string; role: 'Team' | 'Superadmin' },
  client: ApiClient = getApiClient(),
): Promise<AppUser> {
  const response = await client.http.post('/api/users', body);
  return z.object({ user: UserSchema }).parse(response.data).user;
}

export async function setUserActive(
  id: number,
  isActive: boolean,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.put(`/api/users/${id}/status`, { is_active: isActive ? 1 : 0 });
}

export async function deleteUser(id: number, client: ApiClient = getApiClient()): Promise<void> {
  await client.http.delete(`/api/users/${id}`);
}
