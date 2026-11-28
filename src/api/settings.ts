import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/**
 * Settings > Banks (DSA-Web `server/routes/settings.ts`): the one list of bank accounts behind
 * Banking and the Amount Credited > Bank choice. The server validates every field.
 */

const text = z
  .string()
  .nullish()
  .transform((v) => v ?? '');
const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => Number(v ?? 0) || 0);

export const SettingsBankSchema = z.object({
  id: z.number(),
  account_name: text,
  bank_name: text,
  account_number: text,
  ifsc_code: text,
  banking_account_id: z.number().nullish(),
  branch: z.string().nullish(),
  account_type: z.string().nullish(),
  account_holder_name: z.string().nullish(),
  transactions: num,
  usage: z.object({ credits: num, ledger: num, commissions: num }),
});
export type SettingsBank = z.infer<typeof SettingsBankSchema>;

export type SettingsBankInput = {
  account_name: string;
  bank_name: string;
  branch: string;
  account_type: 'CA' | 'Saving';
  ifsc_code: string;
  account_number: string;
  account_holder_name: string;
};

const BankResponse = z.object({ bank: SettingsBankSchema });

export async function listSettingsBanks(
  client: ApiClient = getApiClient(),
): Promise<SettingsBank[]> {
  const response = await client.http.get('/api/settings/banks');
  return z.object({ banks: z.array(SettingsBankSchema) }).parse(response.data).banks;
}

export async function createSettingsBank(
  body: SettingsBankInput,
  client: ApiClient = getApiClient(),
): Promise<SettingsBank> {
  const response = await client.http.post('/api/settings/banks', body);
  return BankResponse.parse(response.data).bank;
}

export async function updateSettingsBank(
  id: number,
  body: SettingsBankInput,
  client: ApiClient = getApiClient(),
): Promise<SettingsBank> {
  const response = await client.http.put(`/api/settings/banks/${id}`, body);
  return BankResponse.parse(response.data).bank;
}

export async function deleteSettingsBank(
  id: number,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.delete(`/api/settings/banks/${id}`);
}
