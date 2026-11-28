import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/**
 * Master-data lists used by the file entry form and filters. Shapes follow the DSA-Web types
 * (`Product`, `SalesMember`, `Bank`, `Firm`); only the fields the mobile screens read are parsed.
 */

export const ProductSchema = z.object({
  id: z.number(),
  name: z.string(),
  acronym: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
});
export type Product = z.infer<typeof ProductSchema>;

export const SalesMemberSchema = z.object({ id: z.number(), name: z.string() });
export type SalesMember = z.infer<typeof SalesMemberSchema>;

export const BankSchema = z.object({ id: z.number(), bank_name: z.string() });
export type Bank = z.infer<typeof BankSchema>;

const optText = z
  .string()
  .nullish()
  .transform((v) => v ?? '');

/** Firm. The invoice sheet also needs its GSTIN, address and bank details. */
export const FirmSchema = z.object({
  id: z.number(),
  firm_name: z.string(),
  gstin: optText,
  state_code: optText,
  address: optText,
  bank_name: optText,
  account_name: optText,
  account_no: optText,
  ifsc_code: optText,
  branch: optText,
});
export type Firm = z.infer<typeof FirmSchema>;

export type MasterData = {
  products: Product[];
  salesMembers: SalesMember[];
  banks: Bank[];
  firms: Firm[];
};

async function fetchList<T extends z.ZodType>(
  client: ApiClient,
  path: string,
  key: string,
  item: T,
): Promise<z.infer<T>[]> {
  const response = await client.http.get(path);
  return z.object({ [key]: z.array(item) }).parse(response.data)[key] as z.infer<T>[];
}

/** Loads the four lists in parallel (the web does the same on mount). */
export async function fetchMasterData(client: ApiClient = getApiClient()): Promise<MasterData> {
  const [products, salesMembers, banks, firms] = await Promise.all([
    fetchList(client, '/api/products', 'products', ProductSchema),
    fetchList(client, '/api/sales-members', 'salesMembers', SalesMemberSchema),
    fetchList(client, '/api/banks', 'banks', BankSchema),
    fetchList(client, '/api/firms', 'firms', FirmSchema),
  ]);
  return { products, salesMembers, banks, firms };
}
