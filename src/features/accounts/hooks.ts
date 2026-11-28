import { useQuery } from '@tanstack/react-query';

import { listAccounts } from '@/api/accounts';

export const accountKeys = { all: ['accounts'] as const, list: ['accounts', 'list'] as const };

/** All invoice ledger rows (the web filters them on the client). */
export function useAccounts() {
  return useQuery({ queryKey: accountKeys.list, queryFn: () => listAccounts() });
}
