import { useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from '@/design/components';

import { OVERSCAN, QUEUE_MAX_HEIGHT, ROW_HEIGHT, visibleRange } from '../layout';
import { palette } from '../palette';
import type { LeadContact } from '../types';

import { QueueRow } from './QueueRow';

export interface QueueTableProps {
  contacts: LeadContact[];
  /** True when the queue itself is empty (no leads), as opposed to no search match. */
  queueIsEmpty: boolean;
  selectedId: string | null;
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
  activeContactId,
  onSelect,
  onCall,
  onEnd,
}: QueueTableProps) {
  const [offsetY, setOffsetY] = useState(0);
  const [viewport, setViewport] = useState(QUEUE_MAX_HEIGHT);

  const contentHeight = contacts.length * ROW_HEIGHT;
  const { start, end } = useMemo(
    () => visibleRange(offsetY, viewport, ROW_HEIGHT, contacts.length, OVERSCAN),
    [offsetY, viewport, contacts.length],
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
          nestedScrollEnabled
          onScroll={onScroll}
          onLayout={onLayout}
          scrollEventThrottle={32}
          style={{ maxHeight: QUEUE_MAX_HEIGHT }}
        >
          <View style={{ height: contentHeight }}>
            <View style={{ height: start * ROW_HEIGHT }} />
            {contacts.slice(start, end).map((contact) => (
              <QueueRow
                key={contact.id}
                contact={contact}
                isSelected={selectedId === contact.id}
                isInCall={activeContactId === contact.id}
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
