import type { ReactNode } from 'react';

import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { SkeletonList } from './Skeleton';

export type StateViewProps = {
  isLoading?: boolean;
  error?: unknown;
  isEmpty?: boolean;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyMessage?: string;
  skeletonRows?: number;
  children: ReactNode;
};

/**
 * The common loading / error / empty convention for every data screen:
 * error -> ErrorState (with retry), loading -> skeleton, empty -> EmptyState, otherwise content.
 */
export function StateView({
  isLoading,
  error,
  isEmpty,
  onRetry,
  emptyTitle = 'Nothing here yet',
  emptyMessage,
  skeletonRows,
  children,
}: StateViewProps) {
  if (error) return <ErrorState error={error} {...(onRetry ? { onRetry } : {})} />;
  if (isLoading) return <SkeletonList {...(skeletonRows ? { rows: skeletonRows } : {})} />;
  if (isEmpty) {
    return <EmptyState title={emptyTitle} {...(emptyMessage ? { message: emptyMessage } : {})} />;
  }
  return <>{children}</>;
}
