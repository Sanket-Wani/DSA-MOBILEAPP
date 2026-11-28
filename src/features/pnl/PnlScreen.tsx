import {
  ChevronDown,
  ChevronRight,
  FileDown,
  Info,
  RefreshCw,
  Settings2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { toAppError } from '@/api/errors';
import { PNL_CATEGORIES, getPnl, setFolderCategory, type PnlCategory } from '@/api/pnl';
import { AlertBar, Pills, ScrollTable, SelectField, SIZE, type Column } from '@/design/compact';
import { Sheet, Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';
import { shareTextFile } from '@/lib/shareFile';

import {
  cellValues,
  columnsOf,
  figuresOf,
  fmt,
  pct,
  pnlCsv,
  pnlFileName,
  rowsOf,
  subtitleOf,
  tileValue,
  tilesOf,
  total,
  type PnlRow,
  type PnlView,
} from './pnl';

const VIEWS: { key: PnlView; label: string }[] = [
  { key: 'annual', label: 'Annual' },
  { key: 'quarterly', label: 'Quarterly' },
  { key: 'monthly', label: 'Monthly' },
];
const CATEGORY_LABEL: Record<PnlCategory, string> = {
  expense: 'Expense',
  income: 'Income',
  exclude: 'Exclude',
};

const COLOR = { profit: '#15803d', loss: '#b91c1c' } as const;

/** More > Profit & Loss Statement for an Indian financial year, by period. */
export function PnlScreen() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [fy, setFy] = useState<number | undefined>(undefined);
  const [view, setView] = useState<PnlView>('annual');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [mappingOpen, setMappingOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const query = useQuery({ queryKey: ['pnl', fy ?? 'current'], queryFn: () => getPnl(fy) });
  const data = query.data;

  const setCategory = useMutation({
    mutationFn: (v: { id: number; category: PnlCategory }) => setFolderCategory(v.id, v.category),
    onSuccess: () => client.invalidateQueries({ queryKey: ['pnl'] }),
    onError: (e) => setMessage(toAppError(e).message || 'Failed to update ledger mapping.'),
  });

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const exportCsv = async () => {
    if (!data) return;
    const result = await shareTextFile({
      fileName: pnlFileName(data, view),
      content: pnlCsv(data, view, expanded),
      mimeType: 'text/csv',
      uti: 'public.comma-separated-values-text',
    });
    if (!result.ok) setMessage('Could not share the P&L file on this device.');
  };

  const figures = data ? figuresOf(data) : null;
  const columns = data ? columnsOf(data, view) : [];
  const rows = data && figures ? rowsOf(data, figures, expanded) : [];
  const revenueTotal = figures ? total(figures.revenue) : 0;

  const tableColumns: Column<PnlRow>[] = [
    {
      key: 'label',
      title: 'Particulars',
      width: 210,
      render: (r) =>
        r.kind === 'section' ? (
          <Text style={styles.section}>{r.label}</Text>
        ) : r.kind === 'line' && r.expandable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${r.label}`}
            accessibilityState={{ expanded: expanded.has(r.key) }}
            onPress={() => toggle(r.key)}
            style={styles.expander}
            hitSlop={8}
          >
            {expanded.has(r.key) ? (
              <ChevronDown size={13} color={theme.colors.textPrimary} />
            ) : (
              <ChevronRight size={13} color={theme.colors.textPrimary} />
            )}
            <Text style={styles.cell}>{r.label}</Text>
          </Pressable>
        ) : (
          <Text
            style={[
              styles.cell,
              r.kind !== 'line' && styles.bold,
              r.kind === 'line' && r.depth ? styles.child : null,
            ]}
          >
            {r.label}
          </Text>
        ),
    },
    ...columns.map<Column<PnlRow>>((c, ci) => ({
      key: c.label,
      title: c.label,
      width: 92,
      right: true,
      render: (r) =>
        r.kind === 'section' ? null : (
          <Text style={[styles.num, r.kind !== 'line' && styles.bold]}>
            {fmt(cellValues(columns, r.values)[ci] ?? 0)}
          </Text>
        ),
    })),
    {
      key: 'total',
      title: view === 'annual' && data ? `FY ${data.fy_label}` : 'Total',
      width: 100,
      right: true,
      render: (r) =>
        r.kind === 'section' ? null : (
          <Text style={[styles.num, styles.bold]}>{fmt(total(r.values))}</Text>
        ),
    },
    ...(view === 'annual'
      ? [
          {
            key: 'pct',
            title: '% of Revenue',
            width: 100,
            right: true,
            render: (r: PnlRow) =>
              r.kind === 'section' || (r.kind === 'line' && r.depth) ? null : (
                <Text style={styles.pct}>{pct(total(r.values), revenueTotal)}</Text>
              ),
          } satisfies Column<PnlRow>,
        ]
      : []),
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
    >
      <View style={styles.headerText}>
        <Text accessibilityRole="header" style={styles.title}>
          Profit &amp; Loss Statement
        </Text>
        <Text style={styles.subtitle}>{data ? subtitleOf(data) : 'Loading…'}</Text>
      </View>

      <View style={styles.controls}>
        <SelectField
          label="Financial year"
          value={String(fy ?? data?.fy ?? '')}
          options={(data?.available_fys ?? []).map((f) => ({
            value: String(f.value),
            label: `FY ${f.label}`,
          }))}
          onChange={(v) => setFy(Number(v))}
        />
        <Pills label="Period columns" options={VIEWS} value={view} onChange={setView} />
        <View style={styles.buttons}>
          <ToolButton
            icon={<Settings2 size={14} color={theme.colors.textPrimary} />}
            label="Ledger mapping"
            onPress={() => setMappingOpen(true)}
          />
          <ToolButton
            icon={<FileDown size={14} color={theme.colors.textPrimary} />}
            label="Export"
            onPress={() => void exportCsv()}
            disabled={!data}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh"
            onPress={() => query.refetch()}
            hitSlop={12}
            style={styles.refresh}
          >
            <RefreshCw size={14} color={theme.colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      {message ? (
        <AlertBar tone="danger" message={message} onDismiss={() => setMessage(null)} />
      ) : null}

      <StateView isLoading={query.isPending} error={query.error} onRetry={() => query.refetch()}>
        {data && figures ? (
          <>
            <View style={styles.tiles}>
              {tilesOf(data, figures).map((t) => (
                <View key={t.label} style={styles.tile}>
                  <Text style={styles.tileLabel}>{t.label}</Text>
                  <Text style={styles.tileValue}>{tileValue(t.value)}</Text>
                  <View style={styles.tileSub}>
                    {t.status ? (
                      <View style={styles.status}>
                        {t.status === 'profit' ? (
                          <TrendingUp size={13} color={COLOR.profit} />
                        ) : (
                          <TrendingDown size={13} color={COLOR.loss} />
                        )}
                        <Text style={[styles.statusText, { color: COLOR[t.status] }]}>
                          {t.status === 'profit' ? 'Profit' : 'Loss'}
                        </Text>
                      </View>
                    ) : null}
                    <Text style={styles.tileSubText}>{t.sub}</Text>
                  </View>
                </View>
              ))}
            </View>

            {data.uncategorised.count > 0 ? (
              <View style={styles.notice}>
                <Info size={15} color="#92400e" />
                <Text style={styles.noticeText}>
                  <Text style={styles.bold}>{data.uncategorised.count}</Text> bank transaction
                  {data.uncategorised.count === 1 ? '' : 's'} this year (
                  {fmt(total(data.uncategorised.debits))} out,{' '}
                  {fmt(total(data.uncategorised.credits))} in) have no ledger head and are not
                  included. Assign ledger heads in Banking to bring them into the statement.
                </Text>
              </View>
            ) : null}

            <ScrollTable
              columns={tableColumns}
              rows={rows}
              rowKey={(r) => (r.kind === 'line' ? r.key : `${r.kind}-${r.label}`)}
              rowStyle={(r) =>
                r.kind === 'section'
                  ? styles.sectionRow
                  : r.kind === 'subtotal'
                    ? styles.subtotalRow
                    : r.kind === 'result'
                      ? styles.resultRow
                      : {}
              }
            />

            <View style={styles.memo}>
              <Text style={styles.memoTitle}>Memo: tax balances (not part of profit)</Text>
              <MemoRow label="GST charged on invoices" value={fmt(total(data.memo.gst_output))} />
              <MemoRow
                label="TDS receivable on invoices"
                value={fmt(total(data.memo.tds_receivable))}
              />
              <MemoRow
                label="TDS deducted on sub-commission (payable)"
                value={fmt(total(data.memo.tds_on_sub_commission))}
              />
            </View>
          </>
        ) : null}
      </StateView>

      <Sheet visible={mappingOpen} title="Ledger mapping" onClose={() => setMappingOpen(false)}>
        <Text style={styles.help}>
          Choose how bank transactions under each master ledger folder appear in the P&amp;L.
          Expense folders show as operating expenses (debits less refunds); Income folders show as
          other income. Use Exclude for transfers, loans, tax payments, client receipts and
          sub-commission payouts — invoices and sub-commission entries are already counted.
        </Text>
        {!data?.folders.length ? (
          <Text style={styles.help}>
            No ledger folders yet. Create them from a transaction&apos;s Ledger Head panel in
            Banking.
          </Text>
        ) : (
          <ScrollView style={styles.mapList}>
            {data.folders.map((f) => (
              <View key={f.id} style={styles.mapRow}>
                <Text style={styles.mapName}>{f.name}</Text>
                <Pills
                  label={`${f.name} category`}
                  value={f.category}
                  options={PNL_CATEGORIES.map((c) => ({ key: c, label: CATEGORY_LABEL[c] }))}
                  onChange={(c) => {
                    if (c !== f.category) setCategory.mutate({ id: f.id, category: c });
                  }}
                />
              </View>
            ))}
          </ScrollView>
        )}
      </Sheet>
    </ScrollView>
  );
}

function ToolButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.tool, disabled && styles.disabled]}
    >
      {icon}
      <Text style={styles.toolText}>{label}</Text>
    </Pressable>
  );
}

function MemoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.memoRow}>
      <Text style={styles.memoLabel}>{label}</Text>
      <Text style={styles.memoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap + 2 },
  headerText: { gap: 2 },
  title: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  subtitle: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  controls: { gap: 10 },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surface,
  },
  toolText: { fontSize: SIZE.text, color: theme.colors.textPrimary, fontWeight: '500' },
  disabled: { opacity: 0.45 },
  refresh: { padding: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    padding: 12,
    gap: 2,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
  },
  tileLabel: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary, fontWeight: '500' },
  tileValue: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  tileSub: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  tileSubText: { fontSize: SIZE.textSmall, color: theme.colors.textTertiary },
  status: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statusText: { fontSize: SIZE.textSmall, fontWeight: '700' },
  notice: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 8,
  },
  noticeText: { flex: 1, fontSize: SIZE.textSmall, color: '#92400e' },
  bold: { fontWeight: '700' },
  section: {
    fontSize: SIZE.textSmall,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionRow: { backgroundColor: theme.colors.surfaceMuted },
  subtotalRow: { backgroundColor: theme.colors.surfaceSubtle },
  resultRow: { backgroundColor: '#eef2ff' },
  cell: { fontSize: SIZE.text, color: theme.colors.textPrimary },
  child: { paddingLeft: 16, color: theme.colors.textSecondary },
  expander: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  num: { fontSize: SIZE.text, color: theme.colors.textPrimary, textAlign: 'right' },
  pct: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary, textAlign: 'right' },
  memo: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  memoTitle: {
    padding: 10,
    fontSize: SIZE.textSmall,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  memoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  memoLabel: { flex: 1, fontSize: SIZE.text, color: theme.colors.textPrimary },
  memoValue: { fontSize: SIZE.text, fontWeight: '600', color: theme.colors.textPrimary },
  help: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary, lineHeight: 17 },
  mapList: { maxHeight: 320 },
  mapRow: {
    gap: 6,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  mapName: { fontSize: SIZE.text, fontWeight: '600', color: theme.colors.textPrimary },
});
