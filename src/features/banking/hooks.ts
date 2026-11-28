import { useQuery } from '@tanstack/react-query';

import {
  listAccountHolders,
  listBankAccounts,
  listInvoiceOptions,
  listInvoiceSuggestions,
  listTransactions,
} from '@/api/banking';
import { listLedgerNodes } from '@/api/ledger';

export const bankingKeys = {
  all: ['banking'] as const,
  accounts: ['banking', 'accounts'] as const,
  holders: ['banking', 'holders'] as const,
  transactions: (accountId: number, month: string) =>
    ['banking', 'transactions', accountId, month] as const,
  invoices: ['banking', 'invoices'] as const,
  suggestions: (id: number) => ['banking', 'suggestions', id] as const,
  ledger: ['banking', 'ledger'] as const,
};

export const useBankAccounts = () =>
  useQuery({ queryKey: bankingKeys.accounts, queryFn: () => listBankAccounts() });

export const useAccountHolders = () =>
  useQuery({ queryKey: bankingKeys.holders, queryFn: () => listAccountHolders() });

export const useTransactions = (accountId: number, month: string) =>
  useQuery({
    queryKey: bankingKeys.transactions(accountId, month),
    queryFn: () => listTransactions(accountId, month),
  });

/** All invoices for the search; the table stays usable when this fails, as in the web. */
export const useInvoiceOptions = () =>
  useQuery({ queryKey: bankingKeys.invoices, queryFn: () => listInvoiceOptions() });

export const useInvoiceSuggestions = (id: number | null) =>
  useQuery({
    queryKey: bankingKeys.suggestions(id ?? 0),
    queryFn: () => listInvoiceSuggestions(id as number),
    enabled: id !== null,
    gcTime: 0,
  });

export const useLedgerNodes = () =>
  useQuery({ queryKey: bankingKeys.ledger, queryFn: () => listLedgerNodes(), gcTime: 0 });
