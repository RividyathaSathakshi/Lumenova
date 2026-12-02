import { useEffect } from 'react';
import { loadSession, syncsToAccount, useSession } from '../lib/session';
import { setAccountRecords } from '../lib/records';
import { setAccountJournal } from '../lib/journal';

/** Loads the session once and points the record and journal stores at the right place. */
export function SessionSync() {
  const session = useSession();
  useEffect(() => {
    loadSession();
  }, []);
  const account = syncsToAccount(session);
  const userId = session.status === 'user' ? session.user.id : null;
  useEffect(() => {
    if (session.status === 'loading') return;
    setAccountRecords(account);
    setAccountJournal(account);
  }, [account, userId, session.status]);
  return null;
}
