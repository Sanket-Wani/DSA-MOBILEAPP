import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react-native';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toAppError } from '@/api/errors';
import { AlertBar } from '@/design/compact';
import { EmptyState, Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';

import { EntryForm } from './components/EntryForm';
import { DisbursementNote } from './components/DisbursementNote';
import { FileCard, type NoteKind } from './components/FileCard';
import { BRAND_BLUE, FOLDER_SURFACE, FolderTabs, LINE } from './components/FolderTabs';
import { NotePad } from './components/NotePad';
import { PanelHeader } from './components/PanelHeader';
import { WelcomeBand } from './components/WelcomeHeader';
import { formFromRecord, newFormState, type FormState } from './formState';
import { useFileList, useFileNotes, useMasterData, useOpenFile } from './hooks';
import { SIZE } from './layout';
import { loadNoteFonts } from './noteFont';
import { FILE_TABS, statusesFor, type FileTab, type LostChip } from './tabs';
import { combineTaps, insideAll, useOutsideTap } from './useOutsideTap';
import type { LoginTab } from './journey';

type Entry =
  | { mode: 'none' }
  | { mode: 'new'; initial: FormState }
  | { mode: 'edit'; id: string; initial: FormState };

/**
 * File Logged-in: welcome header, In-Process / Completed / Lost folder tabs, and inside the panel
 * New File Entry, the paginated list of files (a summary each; tap one for its details), the inline entry
 * / edit form and each file's Log in note. Presentation and wiring only: ids, the tab's status
 * filter and pagination come from the server.
 */
/** Animates the next layout change (a tab growing, a record opening) instead of snapping. */
const smooth = () =>
  LayoutAnimation.configureNext(
    LayoutAnimation.create(
      220,
      LayoutAnimation.Types.easeInEaseOut,
      LayoutAnimation.Properties.opacity,
    ),
  );

export function FileLoggedInScreen() {
  const insets = useSafeAreaInsets();
  // The notepad's handwriting font, loaded once so it is ready when a note first opens.
  useEffect(() => {
    void loadNoteFonts();
  }, []);
  const master = useMasterData();

  const [tab, setTab] = useState<FileTab>('inProcess');
  const [chip, setChip] = useState<LostChip>('all');

  const list = useFileList({
    search: '',
    firmId: 'All',
    bankId: 'All',
    statuses: statusesFor(tab, chip),
  });
  const openFile = useOpenFile();
  // Notepads live on the server (shared with the web); this loads and saves them.
  const { noteOf, setNote } = useFileNotes((list.data?.files ?? []).map((f) => f.id));

  const [entry, setEntry] = useState<Entry>({ mode: 'none' });
  // Records whose details are open (a record shows only its summary until tapped).
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
  const creating = entry.mode === 'new';
  const total = list.data?.total ?? 0;

  const toggleNew = () => {
    smooth();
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

  const emptyMessage =
    tab === 'inProcess'
      ? 'Click "New File Entry" above to register the first client loan file.'
      : 'No files in this tab yet.';

  /** A tab change closes anything open on the old list and starts again from the top. */
  const changeTab = (next: FileTab) => {
    if (next === tab) return;
    smooth();
    setTab(next);
    setChip('all');
    setEntry({ mode: 'none' });
    setOpenNote(null);
    setExpanded(new Set());
  };

  /** Opens or closes a record's details; closing also closes its edit form and note. */
  const toggleExpanded = (id: string) => {
    smooth();
    if (expanded.has(id)) {
      setExpanded((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (entry.mode === 'edit' && entry.id === id) setEntry({ mode: 'none' });
      if (openNote?.id === id) setOpenNote(null);
    } else {
      // Only one record is open at a time: opening this one closes the others, with their edit
      // form and note.
      setExpanded(new Set([id]));
      if (entry.mode === 'edit' && entry.id !== id) setEntry({ mode: 'none' });
      if (openNote && openNote.id !== id) setOpenNote(null);
    }
  };

  /** The entry / edit form. Edit sits inside the file's card, so it drops its own card chrome. */
  const renderForm = (embedded: boolean) =>
    entry.mode !== 'none' && masterData ? (
      <EntryForm
        key={entry.mode === 'edit' ? entry.id : 'new'}
        master={masterData}
        initial={entry.initial}
        {...(entry.mode === 'edit' ? { editingId: entry.id } : {})}
        embedded={embedded}
        onDone={onDone}
      />
    ) : null;

  /**
   * A journey tab was tapped: show that section's note under the card, or close it when it is
   * already the one shown (as the web does).
   */
  const openStage = (id: string, stage: LoginTab | 'Sanction') => {
    const cur = noteOf(id);
    const shown = openNote?.id === id && openNote.kind === 'login' && cur.activeStage === stage;
    if (shown) {
      setOpenNote(null);
      return;
    }
    setNote(id, { ...cur, activeStage: stage });
    setOpenNote({ id, kind: 'login' });
  };
  const toggleDisbursement = (id: string) =>
    setOpenNote((cur) => (cur?.id === id && cur.kind === 'disb' ? null : { id, kind: 'disb' }));

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
        keyboardShouldPersistTaps="handled"
        {...rootProps}
      >
        <WelcomeBand />
        <View style={styles.content}>
          <View>
            <FolderTabs active={tab} onChange={changeTab} />
            <View style={[styles.panel, panelCorners(tab)]}>
              <PanelHeader
                tab={tab}
                count={total}
                chip={chip}
                onChip={(c) => {
                  setChip(c);
                }}
              />
              {list.data?.isSample ? (
                <AlertBar
                  tone="success"
                  message="Sample data: the backend has no files yet. These records are for review only and cannot be saved."
                />
              ) : null}
              {success ? (
                <AlertBar tone="success" message={success} onDismiss={() => setSuccess(null)} />
              ) : null}
              {error ? (
                <AlertBar tone="danger" message={error} onDismiss={() => setError(null)} />
              ) : null}

              {creating ? <View {...insideProps}>{renderForm(false)}</View> : null}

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
                      expanded={expanded.has(f.id)}
                      onToggle={() => toggleExpanded(f.id)}
                      editing={editing}
                      noteData={noteOf(f.id)}
                      openNote={openNote?.id === f.id ? openNote.kind : null}
                      onEdit={() => toggleEdit(f.id)}
                      onStage={(stage) => openStage(f.id, stage)}
                      onDisbursement={() => toggleDisbursement(f.id)}
                      form={editing ? renderForm(true) : null}
                      {...cardInside(f.id, editing)}
                      note={
                        openNote?.kind === 'disb' ? (
                          <DisbursementNote
                            onClose={() => setOpenNote(null)}
                            note={noteOf(f.id)}
                            onChange={(next) => setNote(f.id, next)}
                          />
                        ) : (
                          <NotePad
                            onClose={() => setOpenNote(null)}
                            note={noteOf(f.id)}
                            onChange={(next) => setNote(f.id, next)}
                          />
                        )
                      }
                    />
                  );
                })}
              </StateView>

              {list.isFetching && !list.isPending ? (
                <Text variant="caption" tone="tertiary" accessibilityLiveRegion="polite">
                  Updating…
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.fabWrap, { bottom: theme.space[4] }]} {...insideProps}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={creating ? 'Close Entry Form' : 'New File Entry'}
          accessibilityState={{ disabled: !masterData }}
          disabled={!masterData}
          onPress={toggleNew}
          style={[styles.fab, !masterData && styles.fabOff]}
        >
          {creating ? <X size={26} color="#ffffff" /> : <Plus size={26} color="#ffffff" />}
        </Pressable>
      </View>
    </View>
  );
}

/** The panel's top corner under the first / last tab is square, so the tab and panel join. */
const panelCorners = (tab: FileTab) => ({
  borderTopLeftRadius: tab === FILE_TABS[0]!.key ? 0 : 22,
  borderTopRightRadius: tab === FILE_TABS[FILE_TABS.length - 1]!.key ? 0 : 22,
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f5f7fd' },
  scroll: { flex: 1 },
  fabWrap: { position: 'absolute', right: theme.space[4] },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BRAND_BLUE,
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  fabOff: { opacity: 0.5 },
  panel: {
    backgroundColor: FOLDER_SURFACE,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: LINE,
    padding: SIZE.pad,
    gap: SIZE.gap,
  },
  content: { padding: SIZE.pad, paddingTop: theme.space[3], gap: SIZE.gap },
});
