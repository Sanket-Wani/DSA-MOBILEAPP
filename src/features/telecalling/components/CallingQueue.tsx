import { ChevronRight, Mic, Search } from 'lucide-react-native';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/design/components';
import { colors } from '@/design/tokens';

import { cardStyle } from '../cardStyle';
import { hitSlopFor } from '../layout';
import { palette } from '../palette';
import type { CallLog, FilterTab, LeadContact } from '../types';
import type { SyncStatus } from '../useTelecallingSync';

import { Banner } from './Banner';
import { CountPill } from './CountPill';
import { QueueTable } from './QueueTable';
import { appFontStyle } from '@/design/fonts';

const TABS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Done' },
];

export interface CallingQueueProps {
  contacts: LeadContact[];
  totalCount: number;
  searchQuery: string;
  onSearch: (value: string) => void;
  filterTab: FilterTab;
  onFilterTab: (tab: FilterTab) => void;
  /** Why the last Call press did not start a call (permission, default app, SIM). */
  callNotice: string | null;
  selectedId: string | null;
  callLogs: Record<string, CallLog[]>;
  /** Whether the queue and logs are in step with the server. */
  syncStatus: SyncStatus;
  activeContactId: string | null;
  onSelect: (id: string) => void;
  onCall: (id: string) => void;
  onEnd: () => void;
  /** Opens the saved call recordings. Given only where the recorder exists, so nothing shows elsewhere. */
  onRecordings?: () => void;
}

/**
 * The "Calling Queue": one compact controls card (title, upload/sample, search, filter tabs),
 * upload banners, then the lead cards.
 */
export function CallingQueue(props: CallingQueueProps) {
  const { contacts, totalCount, searchQuery, onSearch, filterTab, onFilterTab, callNotice } = props;

  return (
    <View style={styles.root}>
      <View style={[cardStyle.surface, styles.controls]}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={styles.title} accessibilityRole="header">
              Calling Queue
            </Text>
            <CountPill
              label={String(contacts.length)}
              accessibilityLabel={`${contacts.length} leads`}
            />
          </View>
        </View>

        <View style={styles.search}>
          <Search size={16} color={colors.textTertiary} style={styles.searchIcon} />
          <TextInput
            value={searchQuery}
            onChangeText={onSearch}
            placeholder="Search name/phone..."
            placeholderTextColor={colors.textTertiary}
            accessibilityLabel="Search name or phone"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={appFontStyle(styles.searchInput)}
          />
        </View>

        <View style={styles.segment} accessibilityRole="tablist">
          {TABS.map((tab) => {
            const selected = filterTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => onFilterTab(tab.key)}
                hitSlop={hitSlopFor(80, 34)}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected }}
                style={[styles.segmentItem, selected && styles.segmentItemSelected]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color: selected ? palette.slate900 : palette.slate500,
                      fontWeight: selected ? '700' : '500',
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {props.onRecordings ? (
          <Pressable
            onPress={props.onRecordings}
            accessibilityRole="button"
            accessibilityLabel="Call recordings"
            style={({ pressed }) => [
              styles.recordings,
              pressed && { backgroundColor: colors.actionSecondaryHover },
            ]}
          >
            <Mic size={16} color={colors.textPrimary} />
            <Text style={styles.recordingsText}>Call recordings</Text>
            <ChevronRight size={16} color={colors.textTertiary} />
          </Pressable>
        ) : null}
      </View>

      {/* Only a problem is shown: while the queue is in step with the server there is nothing to say. */}
      {props.syncStatus === 'connecting' || props.syncStatus === 'offline' ? (
        <Text
          style={[styles.sync, props.syncStatus === 'offline' && styles.syncOffline]}
          accessibilityLiveRegion="polite"
        >
          {props.syncStatus === 'connecting'
            ? '○ Connecting to the server…'
            : '○ Offline: changes will be sent when the server is back'}
        </Text>
      ) : null}

      {callNotice ? <Banner tone="error" message={callNotice} /> : null}

      <QueueTable
        // A new search or tab starts the list at the top.
        key={`${filterTab} ${searchQuery}`}
        contacts={contacts}
        queueIsEmpty={totalCount === 0}
        selectedId={props.selectedId}
        callLogs={props.callLogs}
        activeContactId={props.activeContactId}
        onSelect={props.onSelect}
        onCall={props.onCall}
        onEnd={props.onEnd}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  controls: { padding: 12, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  title: { color: palette.slate900, fontSize: 17, lineHeight: 22, fontWeight: '700' },
  sync: { color: palette.green700, fontSize: 11, lineHeight: 15, fontWeight: '600' },
  syncOffline: { color: palette.amber500 },
  search: { height: 40, justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: 12, zIndex: 1 },
  searchInput: {
    height: 40,
    paddingVertical: 0,
    paddingLeft: 36,
    paddingRight: 12,
    backgroundColor: palette.slate50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    color: colors.textPrimary,
    fontSize: 14,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: palette.slate100,
    borderRadius: 12,
    padding: 3,
  },
  segmentItem: {
    flex: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  recordings: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: palette.slate50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  recordingsText: { flex: 1, color: palette.slate900, fontSize: 14, fontWeight: '600' },
  segmentItemSelected: { backgroundColor: colors.surface },
  segmentText: { fontSize: 13, lineHeight: 18 },
});
