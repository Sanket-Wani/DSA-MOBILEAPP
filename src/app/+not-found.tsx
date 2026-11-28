import { Link, Stack } from 'expo-router';

import { EmptyState, Screen } from '@/design/components';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <Screen>
        <EmptyState title="Page not found" message="This link does not match any screen." />
        <Link href="/">Go to Home</Link>
      </Screen>
    </>
  );
}
