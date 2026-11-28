import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
  type EdgeInsets,
} from 'react-native-safe-area-context';

function Insets({ children }: { children: (insets: EdgeInsets) => ReactNode }) {
  return <>{children(useSafeAreaInsets())}</>;
}

/**
 * Safe-area insets for the content of a full-screen `Modal`. On Android a Modal is its own
 * (edge-to-edge) window, so the app's insets do not apply inside it and bottom controls end up
 * under the system navigation bar; it needs its own provider. On iOS the app's insets are right.
 */
export function ModalSafeArea({ children }: { children: (insets: EdgeInsets) => ReactNode }) {
  if (Platform.OS === 'android') {
    return (
      <SafeAreaProvider>
        <Insets>{children}</Insets>
      </SafeAreaProvider>
    );
  }
  return <Insets>{children}</Insets>;
}
