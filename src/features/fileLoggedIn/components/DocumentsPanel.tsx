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
import { RULE_HEIGHT, palette } from '../palette';

import { Checkbox } from './Checkbox';
import { LinkButton, PanelTitle, RemoveButton, RuleRow, SubmittedTag } from './panelParts';
import { NoteInput, NoteText } from './NoteText';

const NAME_COL = 104;
const PERSON_COL = 140;
const HEAD_HEIGHT = 46;

export type DocumentsPanelProps = { note: NoteData; onChange: (next: NoteData) => void };

/**
 * Documents tab: one checklist column per person (Borrower, Co-borrower 1, 2, ...) with an
 * editable name and "+ Add Co-borrower"; the independent "Product Documents" list; and the
 * read-only table of queries raised in PD / Legal / Valuation / In-principle Sanction.
 */
export function DocumentsPanel({ note, onChange }: DocumentsPanelProps) {
  const docs = note.docs;
  const setDocs = (next: typeof docs) => onChange(withDocs(note, next));

  const queryColumns = DOCUMENT_QUERY_COLUMNS.map((c) => ({
    ...c,
    items: (note.queries[c.key] ?? EMPTY_QUERIES).items,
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
      <RuleRow>
        <NoteText style={[styles.cellText, styles.flex, styles.bold]}>Document</NoteText>
        <NoteText style={[styles.cellText, styles.bold]}>Submitted</NoteText>
      </RuleRow>
      {LOAN_DOCS.map((d, i) => (
        <RuleRow key={d}>
          <View style={[styles.flex, styles.docName]}>
            <NoteText style={styles.cellText}>{d}</NoteText>
            {docs.loan[i] ? <SubmittedTag /> : null}
          </View>
          <Checkbox
            label={d}
            checked={docs.loan[i] ?? false}
            onChange={(v) => setDocs(setLoanDoc(docs, i, v))}
          />
        </RuleRow>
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
                {c.items.map((q, i) => (
                  <RuleRow key={`${c.key}-${i}`}>
                    <Checkbox
                      label={`${q.text} (${c.key})`}
                      checked={q.done}
                      onChange={(done) => {
                        const key: QueryKey = c.key;
                        const current = note.queries[key] ?? EMPTY_QUERIES;
                        onChange(withQueries(note, key, toggleQueryDone(current, i, done)));
                      }}
                    />
                    <NoteText style={[styles.cellText, styles.flex, q.done && styles.done]}>
                      {q.text}
                    </NoteText>
                  </RuleRow>
                ))}
              </View>
            ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '700', color: palette.ink },
  push: { flex: 1 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  grid: { flexDirection: 'row' },
  nameCol: { width: NAME_COL },
  personCol: { width: PERSON_COL },
  head: {
    height: HEAD_HEIGHT,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: palette.link,
    paddingRight: 8,
  },
  headText: { fontSize: 12, fontWeight: '700', color: palette.ink },
  cell: {
    height: RULE_HEIGHT + 4,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: palette.rule,
  },
  center: { alignItems: 'center' },
  cellText: { fontSize: 12, color: palette.ink },
  nameField: { marginHorizontal: 6, justifyContent: 'center' },
  nameInput: {
    height: 34,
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
  docName: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  groupTitle: { fontSize: 12, fontWeight: '700', color: palette.ink },
  done: { textDecorationLine: 'line-through', opacity: 0.6 },
});
