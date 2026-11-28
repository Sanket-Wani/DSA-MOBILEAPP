import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SIZE } from '@/design/compact';
import { Button, Text } from '@/design/components';
import { theme } from '@/design/theme';

import { InvoiceRemarks } from './InvoiceRemarks';

/**
 * The web's expanded Accounts row (billing info, amount credited, sub-commission) as a full-screen
 * sheet. Entries save as they are made; "Save Ledger Details" and "Close" refresh the row status.
 */
export function RemarksModal({
  invoiceId,
  title,
  saving,
  onSave,
  onClose,
}: {
  invoiceId: string | null;
  title: string;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={invoiceId !== null} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.bar}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </View>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {invoiceId ? <InvoiceRemarks invoiceId={invoiceId} hideHeader /> : null}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 8 }]}>
          <View style={styles.flex}>
            <Button
              title="Save Ledger Details"
              loading={saving}
              disabled={saving}
              onPress={onSave}
            />
          </View>
          <View style={styles.flex}>
            <Button title="Close" variant="secondary" disabled={saving} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  flex: { flex: 1 },
  bar: {
    padding: SIZE.pad,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  title: { fontSize: 15, fontWeight: '700', color: theme.colors.textPrimary },
  content: { padding: SIZE.pad },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: SIZE.pad,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
});
