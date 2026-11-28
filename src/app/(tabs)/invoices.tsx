import { InvoicesScreen } from '@/features/invoices/InvoicesScreen';
import { withModule } from '@/features/modules/ModuleGate';

/** Invoices tab. Logic and UI live in `src/features/invoices`; works only while it is on. */
export default withModule('invoices', InvoicesScreen);
