import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from '@/design/components';

import { OVERSCAN, QUEUE_MAX_HEIGHT, ROW_HEIGHT, visibleRangeExpanded } from '../layout';
import { palette } from '../palette';
import type { CallLog, LeadContact } from '../types';

import { QueueRow } from './QueueRow';

export interface QueueTableProps {
  contacts: LeadContact[];
  /** True when the queue itself is empty (no leads), as opposed to no search match. */
  queueIsEmpty: boolean;
  selectedId: string | null;
  /** Every lead's call logs by lead id (newest first). */
  callLogs: Record<string, CallLog[]>;
  activeContactId: string | null;
  onSelect: (id: string) => void;
  onCall: (id: string) => void;
  onEnd: () => void;
}

/**
 * The queue as a stack of lead cards. It scrolls up to QUEUE_MAX_HEIGHT and renders only the
 * cards near the viewport, so a large uploaded file stays fast.
 */
export function QueueTable({
  contacts,
  queueIsEmpty,
  selectedId,
  callLogs,
  activeContactId,
  onSelect,
  onCall,
  onEnd,
}: QueueTableProps) {
  const [offsetY, setOffsetY] = useState(0);
  const [viewport, setViewport] = useState(QUEUE_MAX_HEIGHT);

  // The open lead is taller by its details; the rows after it are placed below that.
  const [measured, setMeasured] = useState<{ id: string; height: number } | null>(null);
  const openIndex = selectedId ? contacts.findIndex((c) => c.id === selectedId) : -1;
  // A height measured for another lead does not count.
  const openExtra = openIndex >= 0 && measured?.id === selectedId ? measured.height : 0;
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Bring a newly opened lead to the top of the list.
  useEffect(() => {
    if (openIndex >= 0) scrollRef.current?.scrollTo({ y: openIndex * ROW_HEIGHT, animated: true });
    // only when the open lead changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const contentHeight = contacts.length * ROW_HEIGHT + openExtra;
  const { start, end } = useMemo(
    () =>
      visibleRangeExpanded(
        offsetY,
        viewport,
        ROW_HEIGHT,
        contacts.length,
        OVERSCAN,
        openIndex,
        openExtra,
      ),
    [offsetY, viewport, contacts.length, openIndex, openExtra],
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setOffsetY(e.nativeEvent.contentOffset.y);
  const onLayout = (e: LayoutChangeEvent) => setViewport(e.nativeEvent.layout.height);

  return (
    <View style={styles.container}>
      {contacts.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            {queueIsEmpty ? 'No contacts uploaded yet' : 'No contacts match your search'}
          </Text>
          <Text style={styles.emptyText}>
            {queueIsEmpty
              ? 'Upload an Excel or CSV file in the section above to automatically populate contacts.'
              : 'Try adjusting your search query or switching tabs.'}
          </Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          nestedScrollEnabled
          onScroll={onScroll}
          onLayout={onLayout}
          scrollEventThrottle={32}
          style={{ maxHeight: QUEUE_MAX_HEIGHT }}
        >
          <View style={{ height: contentHeight }}>
            <View style={{ height: start * ROW_HEIGHT + (start > openIndex ? openExtra : 0) }} />
            {contacts.slice(start, end).map((contact) => (
              <QueueRow
                key={contact.id}
                contact={contact}
                isSelected={selectedId === contact.id}
                isInCall={activeContactId === contact.id}
                logs={callLogs[contact.id] ?? NO_LOGS}
                onDetailHeight={
                  selectedId === contact.id
                    ? (height) => setMeasured({ id: contact.id, height })
                    : undefined
                }
                onSelect={onSelect}
                onCall={onCall}
                onEnd={onEnd}
              />
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const NO_LOGS: CallLog[] = [];

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 16 },
  emptyTitle: {
    color: palette.slate500,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyText: {
    color: palette.slate400,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
    textAlign: 'center',
  },
});
