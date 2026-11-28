import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import {
  LOGIN_STAGES,
  QUERY_STAGES,
  EMPTY_QUERIES,
  formatTyped,
  isStageDone,
  stageLabel,
  withQueries,
  withinSanctionCap,
  type LoginStage,
  type NoteData,
  type QueryStage,
  type SanctionSub,
} from '../notepad';
import { palette } from '../palette';

import { Checkbox } from './Checkbox';
import { DocumentsPanel } from './DocumentsPanel';
import { NoteShell } from './NoteShell';
import { AmountInput, RuleRow } from './panelParts';
import { QueriesPanel } from './QueriesPanel';

export type NotePadProps = { note: NoteData; onChange: (next: NoteData) => void };

const heading = (stage: LoginStage, sub: SanctionSub) =>
  stage === 'Sanction'
    ? sub === 'Final'
      ? 'Final Sanction'
      : 'In-principle Sanction'
    : stageLabel(stage);

/**
 * The "Log in" note: a black strip, the six titles with a red / green status dot, then the panel
 * of the selected title on ruled yellow paper. Data is kept by the caller (session memory only).
 */
export function NotePad({ note, onChange }: NotePadProps) {
  const stage = note.activeStage;

  return (
    <NoteShell label="Log in note">
      <View style={styles.titles} accessibilityRole="tablist">
        {LOGIN_STAGES.map((s) => {
          const done = isStageDone(note, s);
          const active = s === stage;
          return (
            <Pressable
              key={s}
              accessibilityRole="tab"
              accessibilityLabel={stageLabel(s)}
              accessibilityHint={done ? 'Completed' : 'Incomplete'}
              accessibilityState={{ selected: active }}
              onPress={() => onChange({ ...note, activeStage: s })}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              style={styles.title}
            >
              <View
                style={[styles.dot, { backgroundColor: done ? palette.dotGreen : palette.dotRed }]}
              />
              <Text style={[styles.titleText, active && styles.titleActive]}>{stageLabel(s)}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.panel} accessibilityLabel={`${stageLabel(stage)} section`}>
        <Text accessibilityRole="header" style={styles.heading}>
          {heading(stage, note.sanctionSub)}
        </Text>
        <Panel note={note} onChange={onChange} />
      </View>
    </NoteShell>
  );
}

function Panel({ note, onChange }: NotePadProps) {
  const stage = note.activeStage;

  if (stage === 'Documents') return <DocumentsPanel note={note} onChange={onChange} />;

  if ((QUERY_STAGES as readonly string[]).includes(stage)) {
    const key = stage as QueryStage;
    return (
      <QueriesPanel
        data={note.queries[key] ?? EMPTY_QUERIES}
        onChange={(next) => onChange(withQueries(note, key, next))}
      />
    );
  }

  if (stage === 'Login') {
    const data = note.queries.Login ?? EMPTY_QUERIES;
    return (
      <RuleRow>
        <Checkbox
          text="Login complete"
          labelFirst
          checked={data.completed}
          onChange={(completed) => onChange(withQueries(note, 'Login', { ...data, completed }))}
        />
      </RuleRow>
    );
  }

  // Sanction: In-principle (queries + amount) / Final (amount).
  const final = note.queries.Final ?? EMPTY_QUERIES;
  return (
    <View>
      <View style={styles.subTabs} accessibilityRole="tablist">
        {(['In-principle', 'Final'] as const).map((t) => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityLabel={t}
            accessibilityState={{ selected: note.sanctionSub === t }}
            onPress={() => onChange({ ...note, sanctionSub: t })}
            hitSlop={8}
            style={[styles.subTab, note.sanctionSub === t && styles.subTabOn]}
          >
            <Text style={[styles.subTabText, note.sanctionSub === t && styles.subTabTextOn]}>
              {t}
            </Text>
          </Pressable>
        ))}
      </View>
      {note.sanctionSub === 'Final' ? (
        <AmountInput
          label="Final sanction amount :-"
          value={final.amount ?? ''}
          disabled={note.disb.locked}
          onChangeText={(t) => {
            const formatted = formatTyped(t);
            if (!withinSanctionCap(formatted)) return;
            onChange(withQueries(note, 'Final', { ...final, amount: formatted }));
          }}
        />
      ) : (
        <QueriesPanel
          data={note.queries.Sanction ?? EMPTY_QUERIES}
          onChange={(next) => onChange(withQueries(note, 'Sanction', next))}
          amountLabel="In-principle amount :-"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  titles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  title: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  titleText: { fontSize: 12, color: palette.ink, fontWeight: '500' },
  titleActive: { fontWeight: '700', color: '#1f1200' },
  panel: {
    backgroundColor: palette.panel,
    borderTopWidth: 1,
    borderTopColor: palette.panelEdge,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  heading: { fontSize: 13.5, fontWeight: '700', color: palette.ink, marginBottom: 6 },
  subTabs: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  subTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: palette.inkSoft,
  },
  subTabOn: { backgroundColor: palette.formBar, borderColor: palette.formBar },
  subTabText: { fontSize: 12, color: palette.inkSoft },
  subTabTextOn: { color: '#ffffff', fontWeight: '700' },
});
