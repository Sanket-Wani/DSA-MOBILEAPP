import { z } from 'zod';

import { getApiClient, TIMEOUTS, type ApiClient } from './client';

/**
 * Compliance repository: `GET/POST /api/compliance/documents`, `PUT .../:id/verify`,
 * `DELETE .../:id`. The PDF itself is `GET .../:id/file` (opened through `downloadAndSharePdf`).
 */

export const ComplianceDocumentSchema = z.object({
  id: z.number(),
  firm_id: z.number(),
  fy: z.string(),
  category: z.string(),
  document_type: z.string(),
  period: z.string(),
  seq: z.number(),
  original_filename: z.string(),
  size_bytes: z.number().nullish(),
  uploaded_by_name: z.string().nullish(),
  uploaded_at: z.string().nullish(),
  verified: z.union([z.boolean(), z.number()]).transform(Boolean),
  verified_by_name: z.string().nullish(),
  verified_at: z.string().nullish(),
});
export type ComplianceDocument = z.infer<typeof ComplianceDocumentSchema>;

const ListSchema = z.object({ documents: z.array(ComplianceDocumentSchema) });

export async function listComplianceDocuments(
  firmId: number,
  fy: string,
  client: ApiClient = getApiClient(),
): Promise<ComplianceDocument[]> {
  const response = await client.http.get('/api/compliance/documents', {
    params: { firm_id: firmId, fy },
  });
  return ListSchema.parse(response.data).documents;
}

export type ComplianceUploadTarget = {
  firmId: number;
  fy: string;
  category: string;
  documentType: string;
  period: string;
};

/** A picked local file as React Native's multipart part. */
export type UploadPart = { uri: string; name: string; type: string };

export async function uploadComplianceDocument(
  target: ComplianceUploadTarget,
  file: UploadPart,
  client: ApiClient = getApiClient(),
): Promise<void> {
  const form = new FormData();
  // React Native's FormData takes a {uri, name, type} object in place of a Blob.
  form.append('file', file as unknown as Blob);
  form.append('firm_id', String(target.firmId));
  form.append('fy', target.fy);
  form.append('category', target.category);
  form.append('document_type', target.documentType);
  form.append('period', target.period);
  await client.http.post('/api/compliance/documents', form, {
    timeout: TIMEOUTS.upload,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

export async function setComplianceVerified(
  id: number,
  verified: boolean,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.put(`/api/compliance/documents/${id}/verify`, { verified });
}

export async function deleteComplianceDocument(
  id: number,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.delete(`/api/compliance/documents/${id}`);
}
