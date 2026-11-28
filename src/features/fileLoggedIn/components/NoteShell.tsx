import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { STRIP_HEIGHT, palette } from '../palette';

/** The sticky-note frame shared by the Log in and Disbursement notes: black strip over yellow paper. */
export function NoteShell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View accessibilityLabel={label} style={styles.note}>
      <View style={styles.strip} />
      <View style={styles.paper}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: 10,
    borderRadius: 4,
    overflow: 'hidden',
    boxShadow: '0 4px 6px rgba(120, 90, 10, 0.25)',
  },
  strip: { height: STRIP_HEIGHT, backgroundColor: palette.strip },
  paper: {
    backgroundImage: `linear-gradient(135deg, ${palette.paperTop} 0%, ${palette.paperBottom} 100%)`,
  },
});
