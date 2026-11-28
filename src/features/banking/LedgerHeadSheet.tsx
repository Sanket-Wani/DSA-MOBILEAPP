import {
  ChevronDown,
  ChevronRight,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';

import { createLedgerNode, deleteLedgerNode, renameLedgerNode } from '@/api/ledger';
import { toAppError } from '@/api/errors';
import { SearchBox, SIZE } from '@/design/compact';
import { Sheet, Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';

import { bankingKeys, useLedgerNodes } from './hooks';
import {
  ancestorsOf,
  buildTree,
  deleteMessage,
  matches,
  pathOf,
  type TreeNode,
} from './ledgerTree';

type Creating = { parentId: number | null; type: 'folder' | 'head' } | null;

/**
 * The web's right-hand "Ledger Heads" panel as a bottom sheet: pick a head for a transaction, and
 * create, rename or delete folders and heads (the same `/api/ledger` calls).
 */
export function LedgerHeadSheet({
  visible,
  selectedId,
  context,
  onSelect,
  onClear,
  onClose,
  onTreeChanged,
}: {
  visible: boolean;
  selectedId: number | null;
  context?: string | undefined;
  onSelect: (head: { id: number; name: string; path: string }) => void;
  onClear: () => void;
  onClose: () => void;
  /** After a rename or delete, so the table can refresh its labels. */
  onTreeChanged: () => void;
}) {
  const client = useQueryClient();
  const query = useLedgerNodes();
  const { roots, byId } = useMemo(() => buildTree(query.data ?? []), [query.data]);

  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState<Creating>(null);
  const [addMenuFor, setAddMenuFor] = useState<number | 'root' | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const opened = useRef(false);

  // Reveal the current head the first time the tree arrives.
  useEffect(() => {
    if (opened.current || !query.data) return;
    opened.current = true;
    setExpanded(ancestorsOf(byId, selectedId));
  }, [query.data, byId, selectedId]);

  const q = search.trim().toLowerCase();
  const reload = () => client.invalidateQueries({ queryKey: bankingKeys.ledger });

  const cancelEdits = () => {
    setCreating(null);
    setRenamingId(null);
    setAddMenuFor(null);
    setDraft('');
  };
  const toggle = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const startCreate = (parentId: number | null, type: 'folder' | 'head') => {
    setAddMenuFor(null);
    setRenamingId(null);
    setDeletingId(null);
    setDraft('');
    setCreating({ parentId, type });
    if (parentId !== null) setExpanded((prev) => new Set(prev).add(parentId));
  };

  const commitCreate = async () => {
    if (!creating) return;
    const name = draft.trim();
    if (!name) return cancelEdits();
    try {
      await createLedgerNode({ parent_id: creating.parentId, node_type: creating.type, name });
      setError(null);
      cancelEdits();
      await reload();
    } catch (e) {
      setError(toAppError(e).message || 'Failed to create.');
    }
  };
  const commitRename = async () => {
    if (renamingId === null) return;
    const name = draft.trim();
    const current = byId.get(renamingId);
    if (!name || !current || name === current.name) return cancelEdits();
    try {
      await renameLedgerNode(renamingId, name);
      setError(null);
      cancelEdits();
      await reload();
      onTreeChanged();
    } catch (e) {
      setError(toAppError(e).message || 'Failed to rename.');
    }
  };
  const confirmDelete = async (n: TreeNode) => {
    try {
      await deleteLedgerNode(n.id);
      setDeletingId(null);
      await reload();
      onTreeChanged();
    } catch (e) {
      setError(toAppError(e).message || 'Failed to delete.');
    }
  };

  const input = (depth: number, type: 'folder' | 'head', onCommit: () => void) => (
    <View style={[styles.row, { paddingLeft: 8 + depth * 16 }]}>
      <View style={styles.chev} />
      {type === 'folder' ? <Folder size={15} color="#b45309" /> : <Tag size={14} color="#0369a1" />}
      <TextInput
        autoFocus
        accessibilityLabel={type === 'folder' ? 'Folder name' : 'Ledger head name'}
        style={styles.input}
        value={draft}
        placeholder={type === 'folder' ? 'Folder name' : 'Ledger head name'}
        placeholderTextColor={theme.colors.textTertiary}
        maxLength={100}
        onChangeText={setDraft}
        onSubmitEditing={onCommit}
        returnKeyType="done"
      />
      <IconBtn label="Cancel" onPress={cancelEdits} icon={<X size={13} color="#64748b" />} />
    </View>
  );

  const addRow = (parentId: number | null, depth: number): ReactNode => {
    const key: number | 'root' = parentId === null ? 'root' : parentId;
    const here = creating !== null && creating.parentId === parentId;
    return (
      <View key={`add-${key}`}>
        {here && creating ? input(depth, creating.type, () => void commitCreate()) : null}
        <View style={[styles.row, { paddingLeft: 8 + depth * 16 }]}>
          <View style={styles.chev} />
          {addMenuFor === key ? (
            <View style={styles.addMenu}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="New subfolder"
                onPress={() => startCreate(parentId, 'folder')}
                style={styles.addChoice}
              >
                <FolderPlus size={13} color="#334155" />
                <Text style={styles.addText}>Folder</Text>
              </Pressable>
              {parentId !== null ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="New ledger head"
                  onPress={() => startCreate(parentId, 'head')}
                  style={styles.addChoice}
                >
                  <FilePlus size={13} color="#334155" />
                  <Text style={styles.addText}>Ledger head</Text>
                </Pressable>
              ) : null}
              <IconBtn
                label="Cancel add"
                onPress={() => setAddMenuFor(null)}
                icon={<X size={13} color="#64748b" />}
              />
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={parentId === null ? 'New master folder' : 'Add'}
              onPress={() => {
                if (parentId === null) startCreate(null, 'folder');
                else {
                  setAddMenuFor(key);
                  setCreating(null);
                }
              }}
              style={styles.addChoice}
            >
              <Plus size={13} color="#334155" />
              <Text style={styles.addText}>{parentId === null ? 'New master folder' : 'Add'}</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  const node = (n: TreeNode, depth: number): ReactNode => {
    if (!matches(n, q)) return null;
    const isFolder = n.node_type === 'folder';
    const open = q ? true : expanded.has(n.id);
    const isSelected = n.id === selectedId;

    if (renamingId === n.id) {
      return <View key={n.id}>{input(depth, n.node_type, () => void commitRename())}</View>;
    }
    if (deletingId === n.id) {
      return (
        <View key={n.id} style={[styles.confirm, { marginLeft: 8 + depth * 16 }]}>
          <Text style={styles.confirmText}>{deleteMessage(n)}</Text>
          <View style={styles.confirmActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Confirm delete ${n.name}`}
              onPress={() => void confirmDelete(n)}
              style={styles.danger}
            >
              <Text style={styles.dangerText}>Delete</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel delete"
              onPress={() => setDeletingId(null)}
              style={styles.ghost}
            >
              <Text style={styles.addText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      );
    }
    return (
      <View key={n.id}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isFolder ? `Folder ${n.name}` : `Assign ${pathOf(byId, n.id)}`}
          accessibilityState={isFolder ? { expanded: open } : { selected: isSelected }}
          onPress={() =>
            isFolder ? toggle(n.id) : onSelect({ id: n.id, name: n.name, path: pathOf(byId, n.id) })
          }
          style={[styles.row, { paddingLeft: 8 + depth * 16 }, isSelected && styles.selected]}
        >
          <View style={styles.chev}>
            {isFolder ? (
              open ? (
                <ChevronDown size={14} color="#475569" />
              ) : (
                <ChevronRight size={14} color="#475569" />
              )
            ) : null}
          </View>
          {isFolder ? (
            open ? (
              <FolderOpen size={15} color="#b45309" />
            ) : (
              <Folder size={15} color="#b45309" />
            )
          ) : (
            <Tag size={14} color="#0369a1" />
          )}
          <Text style={styles.name} numberOfLines={2}>
            {n.name}
          </Text>
          {!isFolder && (n.usage_count || 0) > 0 ? (
            <Text style={styles.count}>{n.usage_count}</Text>
          ) : null}
          <IconBtn
            label={`Rename ${n.name}`}
            onPress={() => {
              cancelEdits();
              setDeletingId(null);
              setDraft(n.name);
              setRenamingId(n.id);
            }}
            icon={<Pencil size={12} color="#475569" />}
          />
          <IconBtn
            label={`Delete ${n.name}`}
            onPress={() => {
              cancelEdits();
              setDeletingId(n.id);
            }}
            icon={<Trash2 size={12} color="#b91c1c" />}
          />
        </Pressable>
        {isFolder && open ? (
          <>
            {n.children.map((c) => node(c, depth + 1))}
            {!q ? addRow(n.id, depth + 1) : null}
          </>
        ) : null}
      </View>
    );
  };

  const selectedPath =
    selectedId !== null && byId.has(selectedId) ? pathOf(byId, selectedId) : null;

  return (
    <Sheet visible={visible} title="Ledger Heads" onClose={onClose}>
      {context ? (
        <Text numberOfLines={2} style={styles.context}>
          {context}
        </Text>
      ) : null}
      <SearchBox
        value={search}
        onChangeText={setSearch}
        placeholder="Search folders and ledger heads..."
        label="Search ledger heads"
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <StateView
        isLoading={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
      >
        <ScrollView style={styles.tree} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {roots.length === 0 && !creating ? (
            <Text style={styles.empty}>
              No ledger heads yet. Create a master folder to get started.
            </Text>
          ) : null}
          {q && !roots.some((r) => matches(r, q)) ? (
            <Text style={styles.empty}>No matches for “{search}”.</Text>
          ) : null}
          {roots.map((r) => node(r, 0))}
          {!q ? addRow(null, 0) : null}
        </ScrollView>
      </StateView>
      {selectedPath ? (
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Current: <Text style={styles.bold}>{selectedPath}</Text>
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove ledger head"
            onPress={onClear}
            style={styles.ghost}
          >
            <Text style={styles.addText}>Remove</Text>
          </Pressable>
        </View>
      ) : null}
    </Sheet>
  );
}

function IconBtn({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={styles.iconBtn}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  context: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  tree: { maxHeight: 300 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingRight: 8,
    borderRadius: 6,
  },
  selected: { backgroundColor: '#dbeafe' },
  chev: { width: 14, alignItems: 'center' },
  name: { flex: 1, fontSize: SIZE.text, color: theme.colors.textPrimary },
  count: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    paddingHorizontal: 6,
    overflow: 'hidden',
  },
  iconBtn: { padding: 6 },
  input: {
    flex: 1,
    height: 32,
    paddingHorizontal: 8,
    fontSize: SIZE.text,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 6,
    color: theme.colors.textPrimary,
  },
  addMenu: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  addChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94a3b8',
  },
  addText: { fontSize: SIZE.textSmall, fontWeight: '500', color: '#334155' },
  confirm: {
    gap: 6,
    padding: 10,
    marginVertical: 4,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
  },
  confirmText: { fontSize: SIZE.text, color: '#7f1d1d' },
  confirmActions: { flexDirection: 'row', gap: 8 },
  danger: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#b91c1c',
  },
  dangerText: { fontSize: SIZE.textSmall, fontWeight: '700', color: '#ffffff' },
  ghost: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
  },
  empty: { padding: 12, fontSize: SIZE.text, color: theme.colors.textSecondary },
  error: { fontSize: SIZE.textSmall, color: '#b91c1c' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  footerText: { flex: 1, fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  bold: { fontWeight: '700', color: theme.colors.textPrimary },
});
