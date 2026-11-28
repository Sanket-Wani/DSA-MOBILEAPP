import { withModule } from '@/features/modules/ModuleGate';
import { TelecallingScreen } from '@/features/telecalling/TelecallingScreen';

/** Telecalling tab. Logic and UI live in `src/features/telecalling`; works only while it is on. */
export default withModule('telecalling', TelecallingScreen);
