import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Segments } from '@/design/compact';
import { theme } from '@/design/theme';

import { CreateInvoice } from './CreateInvoice';
import { ViewInvoices } from './ViewInvoices';

type Tab = 'create' | 'view';

/** The web Invoices module: Create New Invoice and View Invoices. */
export function InvoicesScreen() {
  const [tab, setTab] = useState<Tab>('create');
  return (
    <View style={styles.root}>
      <Segments
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'create', label: 'Create New Invoice' },
          { key: 'view', label: 'View Invoices' },
        ]}
      />
      {tab === 'create' ? <CreateInvoice /> : <ViewInvoices />}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: theme.colors.canvas } });
