import { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { verifySessionToken } from '../server/password.ts';

export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';

export interface DbUserRecord {
  id: number;
  uid: string;
  username: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string;
  linkedEntityId: number | null;
}

export interface AuthRequest extends Request {
  appUser?: DbUserRecord;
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

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Empty token' });
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
  }

  try {
    const [userRow] = await db
      .select({
        id: users.id,
        uid: users.uid,
        username: users.username,
        email: users.email,
        name: users.name,
        role: users.role,
        phone: users.phone,
        linkedEntityId: users.linkedEntityId,
      })
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);

    if (!userRow) {
      return res.status(401).json({ error: 'Unauthorized: User account no longer exists' });
    }

    req.appUser = userRow as DbUserRecord;
    next();
  } catch (error) {
    console.error('Auth user lookup failed:', error);
    return res.status(500).json({ error: 'Authentication verification failed' });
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
