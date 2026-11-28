import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from '@/features/accounts/hooks';
import {
  calculateTax,
  createInvoice,
  listInvoiceableFiles,
  listInvoices,
  listTaxRates,
  lookupInvoiceFile,
  type CreateInvoicePayload,
  type TaxCalculationParams,
} from '@/api';

export const invoiceKeys = {
  all: ['invoices'] as const,
  list: ['invoices', 'list'] as const,
  files: ['invoices', 'files'] as const,
  rates: ['invoices', 'rates'] as const,
};

/** Every invoice; the web filters, sorts and pages them on the client. */
export function useInvoices() {
  return useQuery({ queryKey: invoiceKeys.list, queryFn: () => listInvoices() });
}

/** Files an invoice may be raised for (Sanction, Disburse, Approved). */
export function useInvoiceableFiles() {
  return useQuery({ queryKey: invoiceKeys.files, queryFn: () => listInvoiceableFiles() });
}

export function useTaxRates() {
  return useQuery({
    queryKey: invoiceKeys.rates,
    queryFn: () => listTaxRates(),
    staleTime: 5 * 60_000,
  });
}

/** The server's GST calculation for the typed amount; `null` params means "nothing to calculate". */
export function useTaxCalculation(params: TaxCalculationParams | null) {
  return useQuery({
    queryKey: ['invoices', 'tax', params],
    queryFn: () => calculateTax(params as TaxCalculationParams),
    enabled: params !== null,
    retry: false,
    staleTime: 0,
  });
}

export function useLookupInvoiceFile() {
  return useMutation({ mutationFn: (fileId: string) => lookupInvoiceFile(fileId) });
}

/** Creates the invoice; the list and Accounts refresh so the new row appears there. */
export function useCreateInvoice() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateInvoicePayload) => createInvoice(payload),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: invoiceKeys.list });
      void client.invalidateQueries({ queryKey: accountKeys.all });
    },
  });
}
