import { BankingScreen } from '@/features/banking/BankingScreen';
import { withModule } from '@/features/modules/ModuleGate';

/** More > Banking. Logic and UI live in `src/features/banking`; works only while it is on. */
export default withModule('banking', BankingScreen, '/more');
