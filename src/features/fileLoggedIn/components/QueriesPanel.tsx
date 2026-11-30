import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { StageQueryData } from '../notepad';
import { DROP, RULE_HEIGHT, palette } from '../palette';

import { Checkbox } from './Checkbox';
import { LinkButton, PanelTitle, RemoveButton, RuleRow, useRuleLines } from './panelParts';
import { NoteInput, NoteText } from './NoteText';

/** "Document needed? - [Yes][No]" switch of a query row. */
export function DocNeededSwitch({
  value,
  onChange,
  onPressIn,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  onPressIn?: () => void;
}) {
  return (
    <View style={styles.switchWrap}>
      <NoteText style={styles.switchLabel}>Document needed? -</NoteText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Document needed"
        style={styles.switch}
      >
        {(
          [
            ['Yes', true],
            ['No', false],
          ] as const
        ).map(([label, v]) => (
          <Pressable
            key={label}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked: value === v }}
            onPressIn={onPressIn}
            onPress={() => onChange(v)}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            style={[styles.switchBtn, value === v && styles.switchOn]}
          >
            <NoteText style={[styles.switchText, value === v && styles.switchTextOn]}>
              {label}
            </NoteText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export type QueriesPanelProps = {
  data: StageQueryData;
  onChange: (next: StageQueryData) => void;
  /** When set, the "Completed" row is replaced by an amount input with this label. */
};

/**
 * PD / Legal / Valuation panel.
 * Queries are an ordered list; "+ Add query" turns into the input itself and the query is saved
 * as you type (clearing the text removes it), like the web.
 */
export function QueriesPanel({ data, onChange }: QueriesPanelProps) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [created, setCreated] = useState<number | null>(null);
  const [docNeeded, setDocNeeded] = useState(true);
  const switching = useRef(false);

  const start = () => {
    setCreated(null);
    setText('');
    setDocNeeded(true);
    setEditing(true);
  };

  const onType = (value: string) => {
    setText(value);
    if (value.trim()) {
      if (created == null) {
        setCreated(data.items.length);
        onChange({ ...data, items: [...data.items, { text: value, done: false, docNeeded }] });
      } else {
        onChange({
          ...data,
          items: data.items.map((it, k) => (k === created ? { ...it, text: value } : it)),
        });
      }
    } else if (created != null) {
      setCreated(null);
      onChange({ ...data, items: data.items.filter((_, k) => k !== created) });
    }
  };

  const finish = () => {
    if (created != null) {
      onChange({
        ...data,
        items: data.items.map((it, k) => (k === created ? { ...it, text: it.text.trim() } : it)),
      });
    }
    setCreated(null);
    setText('');
    setEditing(false);
  };

  const pickDocNeeded = (v: boolean) => {
    switching.current = false;
    setDocNeeded(v);
    if (created != null) {
      onChange({
        ...data,
        items: data.items.map((it, j) => (j === created ? { ...it, docNeeded: v } : it)),
      });
    }
  };

  const number = (created ?? data.items.length) + 1;

  return (
    <View>
      <PanelTitle>Query</PanelTitle>
      {data.items.map((q, i) =>
        editing && i === created ? null : (
          <QueryRow key={i} n={i + 1} text={q.text} done={q.done}>
            <RemoveButton
              label={`Remove query ${i + 1}`}
              onPress={() => onChange({ ...data, items: data.items.filter((_, k) => k !== i) })}
            />
            <DocNeededSwitch
              value={q.docNeeded !== false}
              onChange={(v) =>
                onChange({
                  ...data,
                  items: data.items.map((it, k) => (k === i ? { ...it, docNeeded: v } : it)),
                })
              }
            />
          </QueryRow>
        ),
      )}

      <RuleRow>
        {editing ? (
          <>
            <NoteText style={styles.queryNo}>{number}.</NoteText>
            <NoteInput
              autoFocus
              accessibilityLabel="New query"
              value={text}
              placeholder="Type a query"
              onChangeText={onType}
              onSubmitEditing={finish}
              onBlur={() => {
                if (!switching.current) finish();
              }}
              returnKeyType="done"
              style={styles.queryInput}
            />
            <DocNeededSwitch
              value={docNeeded}
              onChange={pickDocNeeded}
              onPressIn={() => {
                switching.current = true;
              }}
            />
          </>
        ) : (
          <LinkButton title="+ Add query" onPress={start} />
        )}
      </RuleRow>

      <RuleRow />

      <RuleRow last>
        <Checkbox
          text="Completed"
          labelFirst
          checked={data.completed}
          onChange={(completed) => onChange({ ...data, completed })}
        />
      </RuleRow>
    </View>
  );
}

/** One raised query: its number and text on the paper's rules, wrapping onto further ones. */
export function QueryRow({
  n,
  text,
  done,
  children,
}: {
  n: number;
  text: string;
  done: boolean;
  children: ReactNode;
}) {
  const { rows, onTextLayout } = useRuleLines();
  return (
    <RuleRow rows={rows}>
      <View style={styles.queryMain}>
        <NoteText style={[styles.queryText, done && styles.done]} onTextLayout={onTextLayout}>
          <NoteText style={styles.queryNo}>{n}.</NoteText> {text}
        </NoteText>
      </View>
      {children}
    </RuleRow>
  );
}

const styles = StyleSheet.create({
  queryMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  queryText: { fontSize: 12, lineHeight: RULE_HEIGHT, color: palette.ink, ...DROP },
  queryNo: { fontWeight: '700', fontSize: 12, lineHeight: RULE_HEIGHT, color: palette.ink },
  done: { textDecorationLine: 'line-through', opacity: 0.6 },
  queryInput: {
    flex: 1,
    height: RULE_HEIGHT - 2,
    fontSize: 12,
    color: palette.ink,
    borderBottomWidth: 1,
    borderBottomColor: palette.inkSoft,
    paddingVertical: 0,
  },
  switchWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  switchLabel: { fontSize: 11, color: palette.inkSoft },
  switch: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: palette.inkSoft,
    borderRadius: 6,
    overflow: 'hidden',
  },
  // 22px tall, 20% less than before (about 28px).
  switchBtn: {
    height: 22,
    justifyContent: 'center',
    paddingHorizontal: 9,
    backgroundColor: '#ffffff',
  },
  switchOn: { backgroundColor: palette.formBar },
  switchText: { fontSize: 11, lineHeight: 14, color: palette.inkSoft },
  switchTextOn: { color: '#ffffff' },
});
