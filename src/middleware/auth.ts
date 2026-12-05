import { Request, Response, NextFunction } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { parents, students, teachers, users } from '../db/schema.ts';

export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: DbUserRecord;
}

const OWNER_EMAIL = 'muntazirimam91@gmail.com';

async function syncUserInDatabase(decoded: DecodedIdToken): Promise<DbUserRecord> {
  const email = (decoded.email ?? '').toLowerCase().trim();
  const displayName = decoded.name ?? email.split('@')[0] ?? 'User';

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.uid, decoded.uid))
    .limit(1);

  if (existing.length > 0) {
    const userRow = existing[0];
    if (email === OWNER_EMAIL && userRow.role !== 'admin') {
      const updated = await db
        .update(users)
        .set({ role: 'admin', email, name: displayName })
        .where(eq(users.uid, decoded.uid))
        .returning();
      return updated[0] as DbUserRecord;
    }
    return userRow as DbUserRecord;
  }

  // Determine initial role cleanly
  let resolvedRole: UserRole = 'parent';
  const [{ count: totalUsers }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users);

  if (email === OWNER_EMAIL || totalUsers === 0) {
    resolvedRole = 'admin';
  } else if (email) {
    const matchedTeacher = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(sql`lower(${teachers.email}) = ${email}`)
      .limit(1);
    if (matchedTeacher.length > 0) {
      resolvedRole = 'teacher';
    } else {
      const matchedStudent = await db
        .select({ id: students.id })
        .from(students)
        .where(sql`lower(${students.email}) = ${email}`)
        .limit(1);
      if (matchedStudent.length > 0) {
        resolvedRole = 'student';
      } else {
        const matchedParent = await db
          .select({ id: parents.id })
          .from(parents)
          .where(sql`lower(${parents.email}) = ${email}`)
          .limit(1);
        if (matchedParent.length > 0) {
          resolvedRole = 'parent';
        }
      }
    }
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      name: displayName,
      role: resolvedRole,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email, name: displayName },
    })
    .returning();

  return inserted[0] as DbUserRecord;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decodedToken;
    req.appUser = await syncUserInDatabase(decodedToken);
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.appUser) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (!allowedRoles.includes(req.appUser.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions for this action' });
    }
    next();
  };
};
