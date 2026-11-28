import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/design/components';

import { formatTyped, withinSanctionCap, type StageQueryData } from '../notepad';
import { palette } from '../palette';

import { Checkbox } from './Checkbox';
import {
  AmountInput,
  LinkButton,
  PanelTitle,
  RemoveButton,
  RuleRow,
  SubmittedTag,
} from './panelParts';

/** "Document needed? - [Yes][No]" switch of a query row. */
function DocNeededSwitch({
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
      <Text style={styles.switchLabel}>Document needed? -</Text>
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
            hitSlop={6}
            style={[styles.switchBtn, value === v && styles.switchOn]}
          >
            <Text style={[styles.switchText, value === v && styles.switchTextOn]}>{label}</Text>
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
  amountLabel?: string;
};

/**
 * PD / Legal / Valuation panel, and the Sanction "In-principle" panel (with `amountLabel`).
 * Queries are an ordered list; "+ Add query" turns into the input itself and the query is saved
 * as you type (clearing the text removes it), like the web.
 */
export function QueriesPanel({ data, onChange, amountLabel }: QueriesPanelProps) {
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
          <RuleRow key={i}>
            <View style={styles.queryMain}>
              <Text style={[styles.queryText, q.done && styles.done]}>
                <Text style={styles.queryNo}>{i + 1}.</Text> {q.text}
              </Text>
              {q.done ? <SubmittedTag /> : null}
            </View>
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
          </RuleRow>
        ),
      )}

      <RuleRow>
        {editing ? (
          <>
            <Text style={styles.queryNo}>{number}.</Text>
            <TextInput
              autoFocus
              accessibilityLabel="New query"
              value={text}
              placeholder="Type a query"
              placeholderTextColor="rgba(43,26,2,0.45)"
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

      {amountLabel ? (
        <AmountInput
          label={amountLabel}
          value={data.amount ?? ''}
          onChangeText={(t) => {
            const formatted = formatTyped(t);
            if (!withinSanctionCap(formatted)) return;
            onChange({ ...data, amount: formatted });
          }}
        />
      ) : (
        <RuleRow last>
          <Checkbox
            text="Completed"
            labelFirst
            checked={data.completed}
            onChange={(completed) => onChange({ ...data, completed })}
          />
        </RuleRow>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  queryMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  queryText: { fontSize: 12, color: palette.ink },
  queryNo: { fontWeight: '700', fontSize: 12, color: palette.ink },
  done: { textDecorationLine: 'line-through', opacity: 0.6 },
  queryInput: {
    flex: 1,
    minHeight: 34,
    fontSize: 12,
    color: palette.ink,
    borderBottomWidth: 1,
    borderBottomColor: palette.inkSoft,
    paddingVertical: 2,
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
  switchBtn: { paddingHorizontal: 9, paddingVertical: 4, backgroundColor: '#ffffff' },
  switchOn: { backgroundColor: palette.formBar },
  switchText: { fontSize: 11, color: palette.inkSoft },
  switchTextOn: { color: '#ffffff' },
});
