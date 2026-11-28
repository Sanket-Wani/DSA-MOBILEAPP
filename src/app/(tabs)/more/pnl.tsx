import { PnlScreen } from '@/features/pnl/PnlScreen';
import { withModule } from '@/features/modules/ModuleGate';

/** More > Profit & Loss. Logic and UI live in `src/features/pnl`; routes stay thin. */
export default withModule('pnl', PnlScreen, '/more');
