import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { repo } from '../db/repository.js';
import { PublicUser, UserRole } from '../types.js';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  department: string;
}

export function signToken(user: PublicUser): string {
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    department: user.department,
  };
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '12h' });
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
      const dbUser = await repo.findUserById(decoded.sub);
      if (dbUser) {
        req.user = {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
          role: dbUser.role,
          department: dbUser.department,
        };
      } else {
        req.user = {
          id: decoded.sub,
          name: decoded.name,
          email: decoded.email,
          role: decoded.role,
          department: decoded.department,
        };
      }
    } catch {
      // Ignore invalid token in optionalAuth; requireAuth will reject if needed
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to obtain a JWT.', code: 'UNAUTHORIZED' });
    return;
  }
  const token = header.slice(7).trim();
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
    req.user = {
      id: decoded.sub,
      name: decoded.name,
      email: decoded.email,
      role: decoded.role,
      department: decoded.department,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.', code: 'INVALID_TOKEN' });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Forbidden: requires role [${allowedRoles.join(', ')}], current role is '${req.user.role}'.`,
        code: 'FORBIDDEN',
      });
      return;
    }
    next();
  };
}
