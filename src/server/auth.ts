import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { verifySession } from './session';
import { ownerTelegramId } from './telegram';

export type UserRow = typeof users.$inferSelect;

/**
 * Who is making this request. Re-read from the database on EVERY request, so blocking someone
 * or approving them takes effect at once.
 *
 * The owner (OWNER_TELEGRAM_ID) is always active and has every reward. On top of that the owner can
 * approve join requests, see the member list, block / unblock people, give VIP, and connect the bot.
 */
export interface Auth {
  user: UserRow;
  userId: number;
  telegramId: number;
  role: 'owner' | 'member';
}

export const isOwner = (telegramId: number) => ownerTelegramId() === telegramId;

/** The Auth for a person acting for themselves (bot buttons, login). */
export function selfAuth(user: UserRow): Auth {
  return { user, userId: user.id, telegramId: user.telegramId, role: isOwner(user.telegramId) ? 'owner' : 'member' };
}

export async function getAuth(req: Request): Promise<Auth | null> {
  const header = req.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return null;
  let claims;
  try {
    claims = verifySession(header.slice(7).trim());
  } catch {
    return null; // SESSION_SECRET missing: nobody is signed in
  }
  if (!claims) return null;
  const { db } = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, claims.sub)).limit(1);
  if (!user || user.telegramId !== claims.tid) return null;
  return selfAuth(user);
}
