import { gstReport } from './gst';
import { MonthlyReportScreen } from './MonthlyReportScreen';

/** More > GST report. */
export function GstReportScreen() {
  return <MonthlyReportScreen config={gstReport} />;
}
