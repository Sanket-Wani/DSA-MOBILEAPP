import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Segments } from '@/design/compact';
import { theme } from '@/design/theme';
import { AccountsScreen } from '@/features/accounts/AccountsScreen';
import { FileLoggedInScreen } from '@/features/fileLoggedIn/FileLoggedInScreen';
import { isEnabled } from '@/features/modules/registry';
import { useModulesStore } from '@/state/modulesStore';

type Card = 'files' | 'accounts';

const CARDS: { key: Card; label: string }[] = [
  { key: 'files', label: 'File Logged-in' },
  { key: 'accounts', label: 'Accounts' },
];

/**
 * The web Dashboard: two cards, File Logged-in (default) and Accounts. A card switched off in
 * Settings > Modules is left out; the first one still on shows, and one card shows alone.
 */
export function DashboardScreen() {
  const disabled = useModulesStore((s) => s.disabled);
  // A card switched off and on again starts fresh (see `resets` in the store).
  const filesResets = useModulesStore((s) => s.resets.files ?? 0);
  const accountsResets = useModulesStore((s) => s.resets.accounts ?? 0);
  const [chosen, setChosen] = useState<Card>('files');
  const cards = CARDS.filter((c) => isEnabled(disabled, c.key));
  const card = cards.some((c) => c.key === chosen) ? chosen : cards[0]?.key;
  return (
    <View style={styles.root}>
      {cards.length > 1 ? (
        <Segments variant="card" active={card ?? 'files'} onChange={setChosen} tabs={cards} />
      ) : null}
      {card === 'files' ? <FileLoggedInScreen key={filesResets} /> : null}
      {card === 'accounts' ? <AccountsScreen key={accountsResets} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: theme.colors.canvas } });
