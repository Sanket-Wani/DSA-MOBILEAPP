import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Segments } from '@/design/compact';
import { theme } from '@/design/theme';

import { BanksTab } from './BanksTab';
import { ModulesTab } from './ModulesTab';

type Tab = 'banks' | 'modules';

/** More > Settings: Banks (the web's one tab) and Modules (switch modules on or off on this phone). */
export function SettingsScreen() {
  const [tab, setTab] = useState<Tab>('banks');
  return (
    <View style={styles.root}>
      <Segments
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'banks', label: 'Banks' },
          { key: 'modules', label: 'Modules' },
        ]}
      />
      {tab === 'banks' ? <BanksTab /> : <ModulesTab />}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: theme.colors.canvas } });
