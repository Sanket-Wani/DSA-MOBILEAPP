import { View } from 'react-native';

import {
  QUERY_STAGES,
  EMPTY_QUERIES,
  stageLabel,
  withQueries,
  type LoginStage,
  type NoteData,
  type QueryStage,
} from '../notepad';

import { Checkbox } from './Checkbox';
import { DocumentsPanel } from './DocumentsPanel';
import { NoteHeading, NoteShell } from './NoteShell';
import { RuleRow } from './panelParts';
import { SanctionStatusPanel } from './SanctionStatusPanel';
import { QueriesPanel } from './QueriesPanel';

export type NotePadProps = {
  note: NoteData;
  onChange: (next: NoteData) => void;
  onClose?: () => void;
};

/** The section's heading: Sanction is called Status, as on the live web. */
const heading = (stage: LoginStage) => (stage === 'Sanction' ? 'Status' : stageLabel(stage));

/**
 * The "Log in" note: a black strip over ruled yellow paper holding ONLY the section opened from
 * the journey tracker, under its heading (as in the web). Which section is shown is
 * `note.activeStage`; the tracker sets it. Data is kept by the
 * caller (session memory only).
 */
export function NotePad({ note, onChange, onClose }: NotePadProps) {
  const stage = note.activeStage;

  return (
    <NoteShell label="Log in note" onClose={onClose}>
      <View accessibilityLabel={`${stageLabel(stage)} section`}>
        <NoteHeading>{heading(stage)}</NoteHeading>
        <Panel note={note} onChange={onChange} />
      </View>
    </NoteShell>
  );
}

function Panel({ note, onChange }: Pick<NotePadProps, 'note' | 'onChange'>) {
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

  // Sanction: the status table.
  return <SanctionStatusPanel note={note} onChange={onChange} />;
}
