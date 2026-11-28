import { withModule } from '@/features/modules/ModuleGate';
import { GstReportScreen } from '@/features/reports/GstReportScreen';

/** More > GST report. Logic and UI live in `src/features/reports`; works only while it is on. */
export default withModule('gst', GstReportScreen, '/more');
