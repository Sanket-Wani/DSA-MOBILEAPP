import type { ReactNode } from 'react';

import { Button, Sheet, Text } from '../components';

import { AlertBar } from './AlertBar';

/**
 * A confirmation as a bottom sheet (the web's confirm modals): a title, what will happen, an
 * optional error from the server, and one action button. The sheet's Close is the Cancel.
 */
export function ConfirmSheet({
  visible,
  title,
  children,
  confirmLabel,
  destructive,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  error?: string | null | undefined;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {error ? <AlertBar tone="danger" message={error} /> : null}
      {typeof children === 'string' ? <Text>{children}</Text> : children}
      <Button
        title={confirmLabel}
        variant={destructive ? 'destructive' : 'primary'}
        loading={!!busy}
        disabled={!!busy}
        onPress={onConfirm}
      />
    </Sheet>
  );
}
