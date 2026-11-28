import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toAppError } from '@/api/errors';
import { FILES_PAGE_SIZE } from '@/api/files';
import { AlertBar, Pagination, SearchBox, SelectField } from '@/design/compact';
import { Button, EmptyState, Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

import { EntryForm } from './components/EntryForm';
import { DisbursementNote } from './components/DisbursementNote';
import { FileCard, type NoteKind } from './components/FileCard';
import { NotePad } from './components/NotePad';
import { formFromRecord, newFormState, type FormState } from './formState';
import { useFileList, useMasterData, useOpenFile } from './hooks';
import { SIZE } from './layout';
import { combineTaps, insideAll, useOutsideTap } from './useOutsideTap';
import { EMPTY_NOTE, disbStatus, isLoginComplete, type NoteData } from './notepad';

type Entry =
  | { mode: 'none' }
  | { mode: 'new'; initial: FormState }
  | { mode: 'edit'; id: string; initial: FormState };

/**
 * File Logged-in: search + Firm / Bank filters + New File Entry, the paginated list of files, the
 * inline entry / edit form and each file's Log in note. Presentation and wiring only: ids,
 * filtering and pagination come from the server.
 */
export function FileLoggedInScreen() {
  const insets = useSafeAreaInsets();
  const master = useMasterData();

  const [search, setSearch] = useState('');
  const [firmId, setFirmId] = useState('All');
  const [bankId, setBankId] = useState('All');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search, 200);

  const list = useFileList({ page, search: debouncedSearch, firmId, bankId });
  const openFile = useOpenFile();

  const [entry, setEntry] = useState<Entry>({ mode: 'none' });
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, NoteData>>({});
  // Only one note is open at a time: which card, and which of its two notes.
  const [openNote, setOpenNote] = useState<{ id: string; kind: NoteKind } | null>(null);

  // Tapping anywhere else closes the open entry / edit form (as clicking outside does in the web).
  const formTap = useOutsideTap(entry.mode !== 'none', () => setEntry({ mode: 'none' }));
  // ...and the same for the open Log in note.
  const noteTap = useOutsideTap(openNote !== null, () => setOpenNote(null));
  const { rootProps } = combineTaps(formTap, noteTap);
  const insideProps = formTap.insideProps;
  /** A card counts as "inside" for the form while it is being edited and for the note while its note is open. */
  const cardInside = (id: string, editing: boolean) => {
    const taps = [...(editing ? [formTap] : []), ...(openNote?.id === id ? [noteTap] : [])];
    return taps.length > 0 ? { viewProps: insideAll(...taps) } : {};
  };

  const masterData = master.data;
  const noteOf = (id: string) => notes[id] ?? EMPTY_NOTE;
  const setNote = (id: string, next: NoteData) => setNotes((prev) => ({ ...prev, [id]: next }));
  const creating = entry.mode === 'new';
  const total = list.data?.total ?? 0;

  const firmOptions = useMemo(
    () => [
      { value: 'All', label: 'All Firms' },
      ...(masterData?.firms ?? []).map((f) => ({ value: String(f.id), label: f.firm_name })),
    ],
    [masterData],
  );
  const bankOptions = useMemo(
    () => [
      { value: 'All', label: 'All Banks' },
      ...(masterData?.banks ?? []).map((b) => ({ value: String(b.id), label: b.bank_name })),
    ],
    [masterData],
  );

  const toggleNew = () => {
    setSuccess(null);
    if (creating) {
      setEntry({ mode: 'none' });
      return;
    }
    if (masterData) setEntry({ mode: 'new', initial: newFormState(masterData) });
  };

  const toggleEdit = async (id: string) => {
    setError(null);
    if (entry.mode === 'edit' && entry.id === id) {
      setEntry({ mode: 'none' });
      return;
    }
    if (!masterData) return;
    try {
      const file = await openFile.mutateAsync(id);
      setEntry({ mode: 'edit', id: file.id, initial: formFromRecord(file, masterData) });
    } catch (e) {
      setError(toAppError(e).message || `Failed to open details for file ${id}`);
    }
  };

  const onDone = (message: string) => {
    setEntry({ mode: 'none' });
    setSuccess(message);
  };

  const resetPage =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  const emptyMessage = debouncedSearch
    ? 'Try adjusting your search query.'
    : 'Click "New File Entry" above to register the first client loan file.';

  const form =
    entry.mode !== 'none' && masterData ? (
      <EntryForm
        key={entry.mode === 'edit' ? entry.id : 'new'}
        master={masterData}
        initial={entry.initial}
        {...(entry.mode === 'edit' ? { editingId: entry.id } : {})}
        onDone={onDone}
      />
    ) : null;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
      {...rootProps}
    >
      {list.data?.isSample ? (
        <AlertBar
          tone="success"
          message="Sample data: the backend has no files yet. These records are for review only and cannot be saved."
        />
      ) : null}
      {success ? (
        <AlertBar tone="success" message={success} onDismiss={() => setSuccess(null)} />
      ) : null}
      {error ? <AlertBar tone="danger" message={error} onDismiss={() => setError(null)} /> : null}

      <View style={styles.toolbar} {...insideProps}>
        <SearchBox
          label="Search files"
          placeholder="Search file ID, client, product, bank..."
          value={search}
          onChangeText={resetPage(setSearch)}
        />
        <SelectField
          variant="filter"
          label="Firm"
          value={firmId}
          options={firmOptions}
          onChange={resetPage(setFirmId)}
        />
        <SelectField
          variant="filter"
          label="Bank"
          value={bankId}
          options={bankOptions}
          onChange={resetPage(setBankId)}
        />
        <Button
          title={creating ? 'Close Entry Form' : 'New File Entry'}
          variant={creating ? 'secondary' : 'primary'}
          onPress={toggleNew}
          disabled={!masterData}
          compact
        />
      </View>

      {creating ? <View {...insideProps}>{form}</View> : null}

      <StateView
        isLoading={list.isPending}
        error={list.error}
        onRetry={() => list.refetch()}
        isEmpty={(list.data?.files.length ?? 0) === 0 && !creating}
        emptyTitle="No file records found"
        emptyMessage={emptyMessage}
      >
        {list.data?.files.length === 0 && creating ? (
          <EmptyState title="No file records found" />
        ) : null}
        {list.data?.files.map((f) => {
          const editing = entry.mode === 'edit' && entry.id === f.id;
          return (
            <FileCard
              key={f.id}
              file={f}
              editing={editing}
              loginComplete={isLoginComplete(noteOf(f.id))}
              disbStatus={disbStatus(noteOf(f.id))}
              openNote={openNote?.id === f.id ? openNote.kind : null}
              onEdit={() => toggleEdit(f.id)}
              onToggleNote={(kind) =>
                setOpenNote((cur) =>
                  cur?.id === f.id && cur.kind === kind ? null : { id: f.id, kind },
                )
              }
              form={editing ? form : null}
              {...cardInside(f.id, editing)}
              note={
                openNote?.kind === 'disb' ? (
                  <DisbursementNote note={noteOf(f.id)} onChange={(next) => setNote(f.id, next)} />
                ) : (
                  <NotePad note={noteOf(f.id)} onChange={(next) => setNote(f.id, next)} />
                )
              }
            />
          );
        })}
        <Pagination
          page={page}
          totalPages={list.data?.totalPages ?? 1}
          totalItems={total}
          pageSize={FILES_PAGE_SIZE}
          onPageChange={setPage}
        />
      </StateView>

      {list.isFetching && !list.isPending ? (
        <Text variant="caption" tone="tertiary" accessibilityLiveRegion="polite">
          Updating…
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap },
  toolbar: { gap: 8 },
});
