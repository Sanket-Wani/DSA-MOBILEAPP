import { UsersScreen } from '@/features/users/UsersScreen';
import { withModule } from '@/features/modules/ModuleGate';

/** More > Users. Logic and UI live in `src/features/users`; routes stay thin. */
export default withModule('users', UsersScreen, '/more');
