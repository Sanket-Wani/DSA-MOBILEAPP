import { StyleSheet } from 'react-native';

import { colors } from '@/design/tokens';

/**
 * The one card surface shared by every Telecalling block (lead cards, filter card, history card),
 * so the screen reads as a single stack of soft, rounded cards.
 */
export const cardStyle = StyleSheet.create({
  surface: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 1,
  },
});
