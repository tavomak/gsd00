import sql from '@/utils/cassetica/db';
import { verifyToken } from '@/utils/cassetica/token';

export const SESSION_COOKIE = 'cassetica_admin';
export const SESSION_TTL = 7 * 24 * 60 * 60;
// Store staff log in at a counter with a customer waiting: keep them in for 90 days.
// Removing the admin row still ends the session at once (getAdmin re-reads it).
export const STORE_SESSION_TTL = 90 * 24 * 60 * 60;

export const sessionCookie = (value, maxAge) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${
    process.env.NODE_ENV === 'production' ? '; Secure' : ''
  }`;

// Re-read the admin row on every request so removing an admin or changing a role applies at once.
export async function getAdmin(req) {
  const payload = verifyToken(req.cookies?.[SESSION_COOKIE]);
  if (payload?.k !== 'session') return null;
  const [admin] = await sql`
    select a.email, a.role, a.store_id, s.name as store_name
    from admins a left join stores s on s.id = a.store_id
    where a.email = ${payload.a}`;
  return admin || null;
}
