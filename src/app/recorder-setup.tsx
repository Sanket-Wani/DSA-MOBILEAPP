import { RecorderSetupScreen } from '@/features/telecalling/components/RecorderSetupScreen';

/** Hidden route, opened only by the deep link `dsa://recorder-setup` (MOD-REC M1). */
export default function RecorderSetupRoute() {
  return <RecorderSetupScreen />;
}
