import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { connectDatabase, isDatabaseConnected } from '../config/db.ts';
import { User } from '../models/User.ts';

const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export const JWT_EXPIRY_SECONDS = 3600; // 1 hour

export interface JwtUserPayload {
  userId: number;
  email: string;
  role: 'customer' | 'admin';
  isVerified?: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtUserPayload & { name: string; isVerified: boolean };
}

export function signToken(payload: JwtUserPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

export function verifyToken(token: string): JwtUserPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtUserPayload;
    if (!decoded || typeof decoded.userId !== 'number') return null;
    return decoded;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function requireDatabase(_req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!isDatabaseConnected() && process.env.MONGODB_URI?.trim()) {
    await connectDatabase();
  }
  if (!isDatabaseConnected()) {
    res.status(503).json({
      error: 'MongoDB is not connected. Add MONGODB_URI in Settings > Secrets or .env to connect your database.',
    });
    return;
  }
  next();
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Your 1-hour session token has expired or is invalid. Please sign in again.' });
    return;
  }

  // Handle virtual env-passcode admin session (userId = 0) or MongoDB user
  if (decoded.userId === 0 && decoded.role === 'admin') {
    req.user = { userId: 0, email: decoded.email, role: 'admin', name: 'Store Admin', isVerified: true };
    next();
    return;
  }

  try {
    const user = await User.findOne({ id: decoded.userId }).select('id name email role isVerified').lean();
    if (!user) {
      res.status(401).json({ error: 'User account not found.' });
      return;
    }

    req.user = {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: Boolean(user.isVerified),
    };
    next();
  } catch {
    res.status(500).json({ error: 'Failed to verify user session.' });
  }
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  const decoded = verifyToken(token);
  if (decoded) {
    if (decoded.userId === 0 && decoded.role === 'admin') {
      req.user = { userId: 0, email: decoded.email, role: 'admin', name: 'Store Admin', isVerified: true };
    } else if (isDatabaseConnected()) {
      try {
        const user = await User.findOne({ id: decoded.userId }).select('id name email role isVerified').lean();
        if (user) {
          req.user = {
            userId: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            isVerified: Boolean(user.isVerified),
          };
        }
      } catch {
        // Ignore optional auth lookup error
      }
    }
  }
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Admin privileges required for this action.' });
    return;
  }
  next();
}
