import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { adminUsers } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  adminRole?: string;
}

export function getEnvAdminEmails(): string[] {
  const raw = process.env['ADMIN_EMAIL'] ?? '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function verifyAdminIdentity(
  token: string,
): Promise<{ decoded: DecodedIdToken; role: string } | null> {
  const decoded = await adminAuth.verifyIdToken(token);
  const email = decoded.email?.trim().toLowerCase();
  if (!email) {
    return null;
  }

  // Only allow Google-verified emails when matching admin list
  if (decoded.email_verified === false) {
    return null;
  }

  const envAdmins = getEnvAdminEmails();
  const isEnvAdmin = envAdmins.includes(email);

  const existingRows = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (existingRows.length > 0) {
    const existing = existingRows[0];
    if (existing.uid !== decoded.uid) {
      await db
        .update(adminUsers)
        .set({ uid: decoded.uid })
        .where(eq(adminUsers.id, existing.id));
    }
    return { decoded, role: existing.role };
  }

  if (isEnvAdmin) {
    const [inserted] = await db
      .insert(adminUsers)
      .values({
        uid: decoded.uid,
        email,
        role: 'owner',
      })
      .onConflictDoUpdate({
        target: adminUsers.email,
        set: { uid: decoded.uid },
      })
      .returning();
    return { decoded, role: inserted?.role ?? 'owner' };
  }

  return null;
}

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يجب تسجيل الدخول للوصول إلى لوحة الإدارة.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'رمز الجلسة غير صالح.' });
    return;
  }

  try {
    const verified = await verifyAdminIdentity(token);
    if (!verified) {
      res.status(403).json({ error: 'ليس لديك صلاحية للوصول إلى لوحة الإدارة بهذا الحساب.' });
      return;
    }
    req.user = verified.decoded;
    req.adminRole = verified.role;
    next();
  } catch (error) {
    console.error('Admin token verification failed:', error);
    res.status(401).json({ error: 'انتهت صلاحية الجلسة أو الرمز غير صحيح. أعد تسجيل الدخول.' });
  }
};

export const requireUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول أولًا.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'رمز الجلسة غير صالح.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    console.error('Customer token verification failed:', error);
    res.status(401).json({ error: 'انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.' });
  }
};

export async function tryVerifyUserToken(authHeader?: string): Promise<DecodedIdToken | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

