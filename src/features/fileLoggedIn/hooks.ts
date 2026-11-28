import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createFile,
  deleteFile,
  fetchMasterData,
  getFile,
  listFiles,
  previewFileId,
  updateFile,
  type FileListParams,
  type FilePayload,
} from '@/api';

import { SAMPLE_FILES, isSampleFile, withSampleFiles, withSampleMaster } from './sampleData';

export const fileKeys = {
  all: ['files'] as const,
  list: (p: FileListParams) => ['files', 'list', p] as const,
  master: ['files', 'master'] as const,
  preview: (productId: string, count: number) => ['files', 'preview', productId, count] as const,
};

/** Products, sales members, banks and firms. Changes rarely, so cached for 5 minutes. */
export function useMasterData() {
  return useQuery({
    queryKey: fileKeys.master,
    queryFn: () => fetchMasterData(),
    select: withSampleMaster,
    staleTime: 5 * 60_000,
  });
}

/** One page of files; the previous page stays on screen while the next one loads. */
export function useFileList(params: FileListParams) {
  return useQuery({
    queryKey: fileKeys.list(params),
    queryFn: () => listFiles(params),
    select: (result) => withSampleFiles(result, params),
    placeholderData: keepPreviousData,
  });
}

/** The id the server will issue for a new file (display only). Failure is tolerated by the caller. */
export function usePreviewFileId(productId: string, count: number, enabled: boolean) {
  return useQuery({
    queryKey: fileKeys.preview(productId, count),
    queryFn: () => previewFileId(productId, count),
    enabled: enabled && productId !== '',
    staleTime: 0,
    retry: false,
  });
}

/** Loads one file for editing. Always fresh. */
export function useOpenFile() {
  return useMutation({
    // Sample records are local; everything else is loaded from the server.
    mutationFn: async (id: string) =>
      isSampleFile(id) ? (SAMPLE_FILES.find((f) => f.id === id) ?? getFile(id)) : getFile(id),
  });
}

export function useFileMutations() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: fileKeys.all });
  const create = useMutation({
    mutationFn: (payload: FilePayload) => createFile(payload),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: (v: { id: string; payload: FilePayload }) => updateFile(v.id, v.payload),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (id: string) => deleteFile(id), onSuccess: refresh });
  return { create, update, remove };
}
