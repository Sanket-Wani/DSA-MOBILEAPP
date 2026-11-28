import { MonthlyReportScreen } from './MonthlyReportScreen';
import { tdsReport } from './tds';

/** More > TDS report. */
export function TdsReportScreen() {
  return <MonthlyReportScreen config={tdsReport} />;
}
