import { ScrollView, StyleSheet, View } from 'react-native';

import {
  DOCUMENT_QUERY_COLUMNS,
  EMPTY_QUERIES,
  LOAN_DOCS,
  PERSON_DOCS,
  addPerson,
  removePerson,
  renamePerson,
  roleLabel,
  setLoanDoc,
  setPersonDoc,
  toggleQueryDone,
  withDocs,
  withQueries,
  type NoteData,
  type QueryKey,
} from '../notepad';
import { DROP, RULE_HEIGHT, palette } from '../palette';

import { Checkbox } from './Checkbox';
import { LinkButton, PanelTitle, RemoveButton, RuleRow, useRuleLines } from './panelParts';
import { NoteInput, NoteText } from './NoteText';

const NAME_COL = 104;
const PERSON_COL = 140;
const HEAD_HEIGHT = RULE_HEIGHT;

export type DocumentsPanelProps = { note: NoteData; onChange: (next: NoteData) => void };

/**
 * Documents tab: one checklist column per person (Borrower, Co-borrower 1, 2, ...) with an
 * editable name and "+ Add Co-borrower"; the independent "Product Documents" list; and the
 * read-only table of queries raised in PD / Legal / Valuation / In-principle Sanction.
 */
export function DocumentsPanel({ note, onChange }: DocumentsPanelProps) {
  const docs = note.docs;
  const setDocs = (next: typeof docs) => onChange(withDocs(note, next));

  // Only queries that need a document come here; one added with "Document needed?" = No stays in
  // the tab it was added in. `index` is its place in that tab's list (for ticking it).
  const queryColumns = DOCUMENT_QUERY_COLUMNS.map((c) => ({
    ...c,
    items: (note.queries[c.key] ?? EMPTY_QUERIES).items
      .map((q, index) => ({ ...q, index }))
      .filter((q) => q.docNeeded !== false),
  }));
  const hasQueries = queryColumns.some((c) => c.items.length > 0);

  return (
    <View>
      <RuleRow>
        <NoteText accessibilityRole="header" style={styles.title}>
          Individual Documents
        </NoteText>
        <View style={styles.push} />
        <LinkButton title="+ Add Co-borrower" onPress={() => setDocs(addPerson(docs))} />
      </RuleRow>

      <View style={styles.grid}>
        {/* Fixed Document column; the person columns scroll sideways beside it. */}
        <View style={styles.nameCol}>
          <View style={styles.head}>
            <NoteText style={styles.headText}>Document</NoteText>
          </View>
          {PERSON_DOCS.map((d) => (
            <View key={d} style={styles.cell}>
              <NoteText style={styles.cellText}>{d}</NoteText>
            </View>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator keyboardShouldPersistTaps="handled">
          {docs.people.map((p, n) => (
            <View key={p.id} style={styles.personCol}>
              <View style={styles.head}>
                <View style={styles.nameField}>
                  <NoteInput
                    accessibilityLabel={`${roleLabel(n)} name`}
                    value={p.name}
                    onChangeText={(t) => setDocs(renamePerson(docs, p.id, t))}
                    style={styles.nameInput}
                  />
                  <NoteText style={styles.nameLabel}>{roleLabel(n)}</NoteText>
                  {n > 0 ? (
                    <View style={styles.removeAt}>
                      <RemoveButton
                        label={`Remove ${roleLabel(n)}`}
                        onPress={() => setDocs(removePerson(docs, p.id))}
                      />
                    </View>
                  ) : null}
                </View>
              </View>
              {PERSON_DOCS.map((d, i) => (
                <View key={d} style={[styles.cell, styles.center]}>
                  <Checkbox
                    label={`${d} (${roleLabel(n)})`}
                    checked={p.docs[i] ?? false}
                    onChange={(v) => setDocs(setPersonDoc(docs, p.id, i, v))}
                  />
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>

      <RuleRow />

      <PanelTitle>Product Documents</PanelTitle>
      {/* Two columns split by a navy line; the header sits on a navy underline. */}
      <RuleRow flush last>
        <View style={styles.pdHead}>
          <View style={[styles.pdName, styles.pdNameHead]}>
            <NoteText style={styles.headText}>Document</NoteText>
          </View>
          <View style={styles.pdCheck}>
            <NoteText style={styles.headText} numberOfLines={1}>
              Submitted
            </NoteText>
          </View>
        </View>
      </RuleRow>
      {LOAN_DOCS.map((d, i) => (
        <ProductDocRow
          key={d}
          name={d}
          checked={docs.loan[i] ?? false}
          onChange={(v) => setDocs(setLoanDoc(docs, i, v))}
        />
      ))}

      <RuleRow />

      {hasQueries ? (
        <View>
          <PanelTitle>Query</PanelTitle>
          {queryColumns
            .filter((c) => c.items.length > 0)
            .map((c) => (
              <View key={c.key}>
                <RuleRow>
                  <NoteText style={styles.groupTitle}>{c.label}</NoteText>
                </RuleRow>
                {c.items.map((q) => (
                  <QueryLine
                    key={`${c.key}-${q.index}`}
                    text={q.text}
                    done={q.done}
                    label={`${q.text} (${c.key})`}
                    onChange={(done) => {
                      const key: QueryKey = c.key;
                      const current = note.queries[key] ?? EMPTY_QUERIES;
                      onChange(withQueries(note, key, toggleQueryDone(current, q.index, done)));
                    }}
                  />
                ))}
              </View>
            ))}
        </View>
      ) : null}
    </View>
  );
}

/** A product document: its name (wrapping onto further rules) and its Submitted tick. */
function ProductDocRow({
  name,
  checked,
  onChange,
}: {
  name: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const { rows, onTextLayout } = useRuleLines();
  return (
    <RuleRow flush rows={rows}>
      <View style={styles.pdName}>
        <NoteText style={[styles.cellText, styles.flex]} onTextLayout={onTextLayout}>
          {name}
        </NoteText>
      </View>
      <View style={styles.pdCheck}>
        <Checkbox
          label={name}
          checked={checked}
          onChange={onChange}
          checkedColor={palette.loginGreen}
        />
      </View>
    </RuleRow>
  );
}

/** A raised query: tick box and text, the text wrapping onto further rules. */
function QueryLine({
  text,
  done,
  label,
  onChange,
}: {
  text: string;
  done: boolean;
  label: string;
  onChange: (done: boolean) => void;
}) {
  const { rows, onTextLayout } = useRuleLines();
  return (
    <RuleRow rows={rows}>
      <Checkbox
        label={label}
        checked={done}
        onChange={onChange}
        checkedColor={palette.loginGreen}
      />
      <NoteText
        style={[styles.cellText, styles.flex, done && styles.done]}
        onTextLayout={onTextLayout}
      >
        {text}
      </NoteText>
    </RuleRow>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, lineHeight: RULE_HEIGHT, fontWeight: '700', color: palette.ink, ...DROP },
  push: { flex: 1 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  grid: { flexDirection: 'row' },
  // A navy line splits the Document column from the people.
  nameCol: { width: NAME_COL, borderRightWidth: 1, borderRightColor: palette.link },
  personCol: { width: PERSON_COL },
  head: {
    height: HEAD_HEIGHT,
    justifyContent: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: palette.link,
    paddingRight: 8,
  },
  headText: {
    fontSize: 13,
    lineHeight: RULE_HEIGHT,
    fontWeight: '700',
    color: palette.ink,
    ...DROP,
  },
  cell: {
    height: RULE_HEIGHT,
    justifyContent: 'center',
  },
  center: { alignItems: 'center' },
  cellText: { fontSize: 13, lineHeight: RULE_HEIGHT, color: palette.ink, ...DROP },
  // One ruled line tall, sitting just above the line like the text beside it.
  nameField: { marginHorizontal: 6, marginBottom: 2, justifyContent: 'center' },
  nameInput: {
    height: 22,
    paddingVertical: 0,
    borderWidth: 1,
    borderColor: palette.inkSoft,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 8,
    paddingRight: 26,
    fontSize: 12,
    fontWeight: '600',
    color: palette.ink,
  },
  nameLabel: {
    position: 'absolute',
    top: -7,
    left: 6,
    paddingHorizontal: 3,
    fontSize: 10,
    lineHeight: 12,
    color: palette.inkSoft,
    backgroundColor: '#fff2a1',
  },
  removeAt: { position: 'absolute', right: 2 },
  pdHead: {
    flex: 1,
    flexDirection: 'row',
    height: RULE_HEIGHT,
    borderBottomWidth: 1,
    borderBottomColor: palette.link,
  },
  pdName: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: 8,
    paddingRight: 8,
    borderRightWidth: 1,
    borderRightColor: palette.link,
  },
  pdNameHead: { alignItems: 'center' },
  // Just wide enough for the "Submitted" heading; the rest goes to the document names.
  pdCheck: { width: 66, alignItems: 'center', justifyContent: 'center' },
  groupTitle: {
    fontSize: 12,
    lineHeight: RULE_HEIGHT,
    fontWeight: '700',
    color: palette.ink,
    ...DROP,
  },
  done: { textDecorationLine: 'line-through', opacity: 0.6 },
});
