import {
  Banknote,
  Calculator,
  Check,
  ListChecks,
  FileText,
  Scale,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { STATE_TEXT, groupState, journeyOf, type JourneyState, type LoginTab } from '../journey';
import type { NoteData } from '../notepad';

/** Colours copied from the web's `.nfl-j-*` rules (shell.css). */
const C = {
  red: '#d23f38',
  green: '#2f9e57',
  navy: '#1e3a8a',
  line: '#cbd5e1',
  disabledFill: '#f1f5f9',
  disabledBorder: '#e2e8f0',
  disabledIcon: '#a8b3c4',
  activeFill: '#fff3a8',
  activeGlow: 'rgba(251, 205, 70, 0.35)',
} as const;

/** Web sizes, a little larger for fingers. The gap between stages carries the connecting line. */
const NODE = 16;
const TAB_W = 41;
const TAB_H = 34;
const TAB_GAP = 7;
const STAGE_GAP = 22;
const LINE_REACH = 14;

type TabSpec = {
  id: string;
  label: string;
  Icon: LucideIcon;
  state: JourneyState;
  completed: boolean;
  disabledReason?: string;
  onPress: () => void;
};

export type JourneyTrackerProps = {
  note: NoteData;
  /** Which of this file's notes is open. */
  open: 'login' | 'disb' | null;
  onStage: (stage: LoginTab | 'Sanction') => void;
  onDisbursement: () => void;
};

/**
 * Login -> Sanction -> Disbursement as in the web's Status column: a title, a node on the timeline
 * and icon-only tabs under it. Tapping a tab opens that section's note (tapping the open one
 * closes it). A node is red while the stage is pending, green with a tick when done, navy while
 * its note is open and grey while an earlier stage is incomplete.
 */
export function JourneyTracker({ note, open, onStage, onDisbursement }: JourneyTrackerProps) {
  const j = journeyOf(note);
  const loginOpen = open === 'login';
  const stage = note.activeStage;
  // Where the open note's stem points: the centre of the open tab, from the row's left edge.
  const [centers, setCenters] = useState<Record<string, number>>({});
  const onCenter = (id: string, x: number) =>
    setCenters((prev) => (prev[id] === x ? prev : { ...prev, [id]: x }));
  const activeId =
    open === 'disb'
      ? 'disb'
      : open === 'login'
        ? (
            {
              Documents: 'documents',
              PD: 'pd',
              Valuation: 'valuation',
              Legal: 'legal',
              Sanction: 'status',
            } as Record<string, string>
          )[stage]
        : undefined;

  const loginTab = (id: string, label: string, Icon: LucideIcon, st: LoginTab): TabSpec => ({
    id,
    label,
    Icon,
    completed: j.done[st],
    state: loginOpen && stage === st ? 'active' : j.done[st] ? 'done' : 'pending',
    onPress: () => onStage(st),
  });
  // Live web: the Sanction tab is "Status"; it is unavailable until Login is complete and shows
  // its green dot as soon as any status is picked (or the sanction is done).
  const statusDone = j.statusPicked || j.sanctionDone;
  const statusTab: TabSpec = {
    id: 'status',
    label: 'Status',
    Icon: ListChecks,
    completed: statusDone,
    disabledReason: 'complete Login first',
    state: !j.loginDone
      ? 'disabled'
      : loginOpen && stage === 'Sanction'
        ? 'active'
        : statusDone
          ? 'done'
          : 'pending',
    onPress: () => onStage('Sanction'),
  };

  return (
    <View style={styles.root} accessibilityLabel="File journey">
      <View style={styles.row}>
        <Group
          onCenter={onCenter}
          title="Login"
          columns={2}
          hasNext
          state={groupState(true, j.loginDone, loginOpen && stage !== 'Sanction')}
          tabs={[
            loginTab('documents', 'Documents', FileText, 'Documents'),
            loginTab('pd', 'Personal Discussion', Users, 'PD'),
            loginTab('valuation', 'Valuation', Calculator, 'Valuation'),
            loginTab('legal', 'Legal', Scale, 'Legal'),
          ]}
        />
        <Group
          onCenter={onCenter}
          title="Sanction"
          columns={1}
          hasNext
          hasPrev
          prevDone={j.loginDone}
          state={groupState(j.loginDone, j.sanctionDone, loginOpen && stage === 'Sanction')}
          tabs={[statusTab]}
        />
        <Group
          onCenter={onCenter}
          title="Disbursement"
          columns={1}
          hasPrev
          prevDone={j.sanctionDone}
          last
          state={groupState(j.sanctionDone, j.disbDone, open === 'disb')}
          tabs={[
            {
              id: 'disb',
              label: 'Disbursement',
              Icon: Banknote,
              completed: j.disbDone,
              disabledReason: 'complete Sanction first',
              state: !j.sanctionDone
                ? 'disabled'
                : open === 'disb'
                  ? 'active'
                  : j.disbDone
                    ? 'done'
                    : 'pending',
              onPress: onDisbursement,
            },
          ]}
        />
      </View>
      {activeId && centers[activeId] !== undefined ? (
        <View pointerEvents="none" style={[styles.stem, { left: centers[activeId] - 8 }]} />
      ) : null}
    </View>
  );
}

type GroupProps = {
  title: string;
  state: JourneyState;
  columns: number;
  tabs: TabSpec[];
  hasNext?: boolean;
  hasPrev?: boolean;
  prevDone?: boolean;
  last?: boolean;
  onCenter: (id: string, x: number) => void;
};

function Group({
  title,
  state,
  columns,
  tabs,
  hasNext,
  hasPrev,
  prevDone,
  last,
  onCenter,
}: GroupProps) {
  // Layout offsets (group in row, tab grid in group, tab in grid) add up to the tab's centre.
  const offsets = useRef({ group: NaN, tabs: NaN, tab: {} as Record<string, number> });
  const report = (id: string) => {
    const o = offsets.current;
    const t = o.tab[id];
    if (!Number.isNaN(o.group) && !Number.isNaN(o.tabs) && t !== undefined) {
      onCenter(id, o.group + o.tabs + t + TAB_W / 2);
    }
  };
  const reportAll = () => tabs.forEach((t) => report(t.id));
  return (
    <View
      style={[styles.group, !last && { marginRight: STAGE_GAP }]}
      onLayout={(e) => {
        offsets.current.group = e.nativeEvent.layout.x;
        reportAll();
      }}
    >
      <Text style={[styles.title, state === 'disabled' && styles.titleOff]}>{title}</Text>
      <View
        style={styles.track}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {hasPrev ? (
          <View style={[styles.line, styles.lineBefore, prevDone && styles.lineDone]} />
        ) : null}
        {hasNext ? (
          <View style={[styles.line, styles.lineAfter, state === 'done' && styles.lineDone]} />
        ) : null}
        <Node title={title} state={state} />
      </View>
      <View
        accessibilityRole="toolbar"
        accessibilityLabel={`${title} sections`}
        style={[styles.tabs, { width: columns * TAB_W + (columns - 1) * TAB_GAP }]}
        onLayout={(e) => {
          offsets.current.tabs = e.nativeEvent.layout.x;
          reportAll();
        }}
      >
        {tabs.map((t) => (
          <JourneyTab
            key={t.id}
            {...t}
            onLayoutX={(x) => {
              offsets.current.tab[t.id] = x;
              report(t.id);
            }}
          />
        ))}
      </View>
    </View>
  );
}

function Node({ title, state }: { title: string; state: JourneyState }) {
  return (
    <View
      testID={`journey-node-${title}`}
      style={[
        styles.node,
        state === 'done' && styles.nodeDone,
        state === 'active' && styles.nodeActive,
        state === 'disabled' && styles.nodeOff,
      ]}
    >
      {state === 'pending' ? <Heartbeat /> : null}
      {state === 'done' ? (
        <Check size={10} strokeWidth={3.5} color="#ffffff" />
      ) : (
        <View
          style={[
            styles.nodeDot,
            state === 'active' && { backgroundColor: C.navy },
            state === 'disabled' && { backgroundColor: C.line },
          ]}
        />
      )}
    </View>
  );
}

/** The web's heartbeat: the red ring of a pending stage pulses outward once per beat. */
function Heartbeat() {
  const reduced = useReducedMotion();
  const [t] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: 667,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [t, reduced]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.beat,
        reduced
          ? { opacity: 0.35, transform: [{ scale: 1.25 }] }
          : {
              opacity: t.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }),
              transform: [
                { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.9] }) },
              ],
            },
      ]}
    />
  );
}

function JourneyTab({
  label,
  Icon,
  state,
  completed,
  disabledReason,
  onPress,
  onLayoutX,
}: TabSpec & { onLayoutX: (x: number) => void }) {
  const tip =
    state === 'disabled' && disabledReason
      ? `${label} (${disabledReason})`
      : `${label} · ${STATE_TEXT[state]}`;
  const disabled = state === 'disabled';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tip}
      accessibilityState={{ disabled, selected: state === 'active' }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      onLayout={(e) => onLayoutX(e.nativeEvent.layout.x)}
      style={[styles.tab, disabled && styles.tabOff, state === 'active' && styles.tabActive]}
    >
      <Icon size={17} color={disabled ? C.disabledIcon : C.navy} />
      {completed ? (
        <View testID="journey-badge" style={[styles.badge, { backgroundColor: C.green }]} />
      ) : !disabled ? (
        <View testID="journey-badge" style={[styles.badge, { backgroundColor: C.red }]} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'visible' },
  row: { flexDirection: 'row', alignItems: 'flex-start', overflow: 'visible' },
  // The black pointer joining the open tab to its note (the web's note connector).
  stem: {
    position: 'absolute',
    top: '100%',
    marginTop: 0,
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#000000',
  },
  group: { alignItems: 'center', overflow: 'visible' },
  title: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    marginBottom: 6,
  },
  titleOff: { color: theme.colors.textTertiary },
  track: { width: '100%', height: NODE, overflow: 'visible', alignItems: 'center' },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 2,
    borderColor: C.red,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: { borderColor: C.green, backgroundColor: C.green },
  nodeActive: { borderColor: C.navy, boxShadow: `0 0 0 2px #ffffff, 0 0 0 3.5px ${C.navy}` },
  nodeOff: { borderColor: C.line, backgroundColor: C.disabledFill },
  nodeDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: C.red },
  beat: {
    position: 'absolute',
    top: -5,
    left: -5,
    right: -5,
    bottom: -5,
    borderRadius: NODE,
    borderWidth: 2,
    borderColor: 'rgba(210, 63, 56, 0.9)',
  },
  line: {
    position: 'absolute',
    top: NODE / 2 - 1,
    height: 2,
    borderRadius: 2,
    backgroundColor: C.line,
  },
  lineAfter: { left: '50%', marginLeft: NODE / 2 + 3, right: -LINE_REACH },
  lineBefore: { right: '50%', marginRight: NODE / 2 + 3, left: -LINE_REACH },
  lineDone: { backgroundColor: C.green },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TAB_GAP,
    marginTop: 8,
    justifyContent: 'center',
  },
  tab: {
    width: TAB_W,
    height: TAB_H,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabOff: { borderColor: C.disabledBorder, backgroundColor: C.disabledFill },
  tabActive: {
    borderColor: C.navy,
    backgroundColor: C.activeFill,
    boxShadow: `0 0 0 2px ${C.activeGlow}`,
  },
  badge: { position: 'absolute', top: -2, right: -2, width: 6, height: 6, borderRadius: 3 },
});
