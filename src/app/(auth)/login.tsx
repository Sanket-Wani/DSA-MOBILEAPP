import { EmptyState, Screen } from '@/design/components';

/** Placeholder. Authentication is not implemented in the foundation (unit S1). */
export default function LoginScreen() {
  return (
    <Screen title="Sign in">
      <EmptyState
        title="Sign in"
        message="This screen is a placeholder. Authentication has not been built yet."
      />
    </Screen>
  );
}
