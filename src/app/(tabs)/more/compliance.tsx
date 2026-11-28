import { ComplianceScreen } from '@/features/compliance/ComplianceScreen';
import { withModule } from '@/features/modules/ModuleGate';

/** More > Compliance. Logic and UI live in `src/features/compliance`; works only while it is on. */
export default withModule('compliance', ComplianceScreen, '/more');
