import { Grip } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';

import { colors } from '@/design/tokens';
import { WelcomeBand } from '@/features/fileLoggedIn/components/WelcomeHeader';

import { ActiveDialer } from './components/ActiveDialer';
import { CallingQueue } from './components/CallingQueue';
import { CallScreen } from './components/CallScreen';
import { DialPad } from './components/DialPad';
import { DialerStatusRow } from './components/DialerStatusRow';
import { RecordingsSheet } from './components/RecordingsSheet';
import { SimPicker } from './components/SimPicker';
import { dialer as defaultDialer, type Dialer } from './dialer';
import { collectAndUpload, recorder as defaultRecorder, type Recorder } from './recording';
import { useTelecalling } from './useTelecalling';
import type { TelecallingSyncApi } from './useTelecallingSync';

/** Space kept above a section when the page scrolls to it. */
const SCROLL_MARGIN = 12;

/**
 * Telecalling: the web screen's three sections as one column on a phone, in the web's stacked
 * order: Calling Queue, the dialer (only during a call), then Calling History & Logs. The page
 * scrolls to the dialer when a call starts and to the history when a lead is tapped, because the
 * web shows them side by side and here they would otherwise start off-screen.
 *
 * Pressing Call opens a full-screen call view over everything. Its back arrow (and the Android
 * back button) minimise it: the call keeps running and the in-page dialer card shows instead;
 * tapping that card reopens the call view. Ending the call closes it.
 */
export function TelecallingScreen({
  dialer = defaultDialer,
  sync,
  recorder = defaultRecorder,
}: { dialer?: Dialer; sync?: TelecallingSyncApi | null; recorder?: Recorder } = {}) {
  const recorderHere = recorder.mode === 'native';
  // Only a call placed from here is recorded into the app: the recorder is told which lead is being called
  // (id and name as shown here, never the number) right before the call is placed.
  const onPlacing = useCallback(
    (lead: { id: string; name: string }) => {
      if (recorderHere) recorder.noteCall(lead.id, lead.name);
    },
    [recorder, recorderHere],
  );
  const t = useTelecalling(dialer, sync, onPlacing);
  const [recordingsOpen, setRecordingsOpen] = useState(false);

  // A call's recording reaches the phone a moment after hang-up: collect it a few seconds after the call
  // ends, so it is in the list by the time the list is opened.
  const callRunning = t.state.activeCall !== null;
  const wasRunning = useRef(false);
  useEffect(() => {
    const ended = wasRunning.current && !callRunning;
    wasRunning.current = callRunning;
    if (!ended || !recorderHere) return;
    const timer = setTimeout(() => void collectAndUpload(recorder), 4000);
    return () => clearTimeout(timer);
  }, [callRunning, recorder, recorderHere]);

  // When the screen opens (the app's start): read the server's retention period and drop what is past it, and send
  // anything an earlier call left waiting (for example one made while the server could not be reached).
  useEffect(() => {
    if (recorderHere) void collectAndUpload(recorder);
  }, [recorder, recorderHere]);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [dialPadOpen, setDialPadOpen] = useState(false);
  const scrolledForCall = useRef<string | null>(null);

  const activeCall = t.state.activeCall;
  const activeId = activeCall?.contactId ?? null;

  // The full-screen call view is open while a call runs, unless it was minimised for this call.
  const [callSeq, setCallSeq] = useState(0);
  const [minimizedSeq, setMinimizedSeq] = useState<number | null>(null);
  const callScreenOpen = activeCall !== null && minimizedSeq !== callSeq;
  const activeContact = t.state.contacts.find((c) => c.id === activeId) ?? null;
  const activeLogs = activeId ? (t.state.callLogs[activeId] ?? []) : [];
  const startCall = (id: string) => {
    setCallSeq((n) => n + 1);
    t.startCall(id);
  };

  const scrollTo = (y: number) =>
    scrollRef.current?.scrollTo({ y: Math.max(0, y - SCROLL_MARGIN), animated: true });

  const onDialerLayout = (e: LayoutChangeEvent) => {
    // Scroll once per call, not again when the keypad changes the card's height.
    if (activeId && scrolledForCall.current !== activeId) {
      scrolledForCall.current = activeId;
      scrollTo(e.nativeEvent.layout.y);
    }
    if (!activeId) scrolledForCall.current = null;
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        style={styles.root}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* The same greeting and logo band as File Logged-in, running edge to edge. */}
        <WelcomeBand bleed={12} />
        <DialerStatusRow dialer={dialer} />
        <CallingQueue
          callNotice={t.callNotice}
          contacts={t.filteredContacts}
          totalCount={t.state.contacts.length}
          searchQuery={t.searchQuery}
          onSearch={t.setSearchQuery}
          filterTab={t.filterTab}
          onFilterTab={t.setFilterTab}
          selectedId={t.state.selectedId}
          callLogs={t.state.callLogs}
          syncStatus={t.syncStatus}
          activeContactId={activeId}
          onSelect={t.selectContact}
          onCall={startCall}
          onEnd={t.endCall}
          {...(recorderHere ? { onRecordings: () => setRecordingsOpen(true) } : {})}
        />

        {activeCall && !callScreenOpen ? (
          <View onLayout={onDialerLayout}>
            <ActiveDialer
              call={activeCall}
              onToggle={t.toggle}
              onDisposition={t.setDisposition}
              onKey={t.pressKey}
              onEnd={t.endCall}
              onExpand={() => setMinimizedSeq(null)}
            />
          </View>
        ) : null}

        {activeCall ? (
          <CallScreen
            visible={callScreenOpen}
            call={activeCall}
            contact={activeContact}
            logs={activeLogs}
            onMinimize={() => setMinimizedSeq(callSeq)}
            onToggle={t.toggle}
            onDisposition={t.setDisposition}
            onKey={t.pressKey}
            onEnd={t.endCall}
          />
        ) : null}
        <SimPicker
          sims={t.simChoice?.sims ?? null}
          onChoose={t.chooseSim}
          onCancel={t.cancelSimChoice}
        />
        {recorderHere ? (
          <RecordingsSheet
            visible={recordingsOpen}
            recorder={recorder}
            onClose={() => setRecordingsOpen(false)}
          />
        ) : null}
      </ScrollView>

      {/* A dial pad for any number that is not in the queue. */}
      <Pressable
        onPress={() => setDialPadOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Open dialer"
        style={styles.fab}
      >
        <Grip size={26} color="#ffffff" />
      </Pressable>
      <DialPad
        visible={dialPadOpen}
        onClose={() => setDialPadOpen(false)}
        onCall={(number) => t.dialNumber(number)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // Square, bottom right, above the tab bar (the same button as on the Home screen).
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b4ea2',
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  root: { flex: 1, backgroundColor: colors.canvas },
  // The tab bar already accounts for the bottom safe area.
  content: { padding: 12, paddingBottom: 16, gap: 12 },
});
