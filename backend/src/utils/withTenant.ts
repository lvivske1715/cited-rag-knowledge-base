import type { Transaction } from 'sequelize';
import { sequelize } from '../config/database';

export const TENANT_ROLE = 'cited_app';

// The connecting user owns the tables (and is a superuser in Docker), and both bypass row-level
// security. Switching to the restricted role for the transaction is what makes the policies apply.
export function withTenant<T>(
  organizationId: string,
  work: (transaction: Transaction) => Promise<T>,
): Promise<T> {
  return sequelize.transaction(async (transaction) => {
    await sequelize.query(
      `SELECT set_config('app.organization_id', $1, true), set_config('role', $2, true)`,
      { bind: [organizationId, TENANT_ROLE], transaction },
    );

    return work(transaction);
  });
}
