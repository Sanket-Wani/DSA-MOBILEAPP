import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  createFile,
  deleteFile,
  fetchFileNotes,
  fetchMasterData,
  getFile,
  listFiles,
  previewFileId,
  saveFileNote,
  updateFile,
  type FileListParams,
  type FilePayload,
} from '@/api';

import { applyServer, changedEntries } from './noteSync';
import { EMPTY_NOTE, type NoteData } from './notepad';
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

/** How long after the last change the notes are saved (the web waits the same 600 ms). */
const SAVE_DELAY_MS = 600;

/**
 * The notepads of the files on screen, kept on the server like the web does, so the web and the
 * app show the same notes and nothing is lost on a refresh.
 *
 * - Loads the notes of `ids` (every time the list changes, and when the app returns to the
 *   foreground) and merges them in. A value changed here and not yet saved is kept.
 * - Saves what changed 600 ms after the last change, and once more when the screen closes or the
 *   app goes to the background. A failed save is retried at the next change.
 * - Sample files (development only) are never sent to the server.
 */
export function useFileNotes(ids: readonly string[]) {
  const realIds = ids.filter((id) => !isSampleFile(id));
  const idKey = realIds.join(',');

  const [notes, setNotes] = useState<Record<string, NoteData>>({});
  const notesRef = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
  });
  /** What the server is known to hold per file and key (json). Present = the file is loaded. */
  const synced = useRef<Record<string, Record<string, string>>>({});

  const query = useQuery({
    queryKey: [...fileKeys.all, 'notes', idKey],
    queryFn: () => fetchFileNotes(realIds),
    enabled: realIds.length > 0,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  // Merge what the server sent into the notes.
  useEffect(() => {
    const server = query.data;
    if (!server) return;
    // From the latest state (not a captured one), so an edit made while this loads is not lost.
    setNotes((prev) => {
      const next = { ...prev };
      for (const id of realIds) {
        const result = applyServer(next[id] ?? EMPTY_NOTE, server[id] ?? {}, synced.current[id]);
        next[id] = result.note;
        synced.current[id] = result.synced;
      }
      return next;
    });
    // realIds is derived from idKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);

  const flush = useCallback(() => {
    for (const [id, note] of Object.entries(notesRef.current)) {
      const known = synced.current[id];
      if (!known) continue; // not loaded yet: never write over what the server has
      for (const { key, value, json } of changedEntries(note, known)) {
        known[key] = json;
        saveFileNote(id, key, value).catch(() => {
          delete known[key]; // retried at the next change
        });
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [notes, flush]);
  useEffect(() => flush, [flush]);

  const { refetch } = query;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch();
      else flush();
    });
    return () => sub.remove();
  }, [refetch, flush]);

  const noteOf = (id: string): NoteData => notes[id] ?? EMPTY_NOTE;
  const setNote = (id: string, next: NoteData) => setNotes((prev) => ({ ...prev, [id]: next }));
  return { noteOf, setNote };
}
