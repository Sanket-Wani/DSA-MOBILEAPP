import { TransactionsScreen } from '@/features/banking/TransactionsScreen';
import { withModule } from '@/features/modules/ModuleGate';

/** More > Banking > transactions of one account and month (params: accountId, ym). Banking switch. */
export default withModule('banking', TransactionsScreen, '/more');
