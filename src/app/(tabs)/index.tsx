import { DashboardScreen } from '@/features/dashboard/DashboardScreen';
import { withModule } from '@/features/modules/ModuleGate';

/** Home tab: the web Dashboard (File Logged-in and Accounts). Works only while a card is on. */
export default withModule('home', DashboardScreen);
