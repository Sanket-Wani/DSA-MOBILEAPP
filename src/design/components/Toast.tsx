import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { theme } from '../theme';

import { Text } from './Text';

export type ToastTone = 'info' | 'success' | 'danger';

type ToastState = { message: string; tone: ToastTone; id: number } | null;

type ToastApi = { show: (message: string, tone?: ToastTone) => void };

const ToastContext = createContext<ToastApi | null>(null);

const DURATION_MS = 4_000;

const toneColors: Record<ToastTone, { bg: string; fg: string }> = {
  info: { bg: theme.colors.actionPrimary, fg: theme.colors.textInverse },
  success: { bg: theme.colors.success, fg: theme.colors.textInverse },
  danger: { bg: theme.colors.danger, fg: theme.colors.textInverse },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const counter = useRef(0);
  const insets = useSafeAreaInsets();

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    clearTimeout(timer.current);
    counter.current += 1;
    setToast({ message, tone, id: counter.current });
    timer.current = setTimeout(() => setToast(null), DURATION_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <View
          pointerEvents="none"
          style={[styles.wrap, { top: insets.top + theme.space[2] }]}
          accessibilityLiveRegion="polite"
        >
          <View style={[styles.toast, { backgroundColor: toneColors[toast.tone].bg }]}>
            <Text variant="bodySmall" style={{ color: toneColors[toast.tone].fg }}>
              {toast.message}
            </Text>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>.');
  return ctx;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: theme.space[4], right: theme.space[4], alignItems: 'center' },
  toast: {
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[3],
    borderRadius: theme.radius.md,
    ...theme.shadow.popover,
  },
});
