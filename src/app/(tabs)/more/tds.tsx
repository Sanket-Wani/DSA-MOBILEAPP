import { withModule } from '@/features/modules/ModuleGate';
import { TdsReportScreen } from '@/features/reports/TdsReportScreen';

/** More > TDS report. Logic and UI live in `src/features/reports`; works only while it is on. */
export default withModule('tds', TdsReportScreen, '/more');
