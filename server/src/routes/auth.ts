import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { repo } from '../db/repository.js';
import { AuthenticatedRequest, requireAuth, signToken } from '../middleware/auth.js';
import { authLoginRateLimiter } from '../middleware/rateLimit.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().trim().email().optional(),
  password: z.string().min(1).optional(),
  demoRole: z.enum(['technician', 'supervisor', 'admin']).optional(),
});

authRouter.get('/demo-accounts', asyncHandler(async (_req, res) => {
  const users = await repo.listUsers();
  res.json({
    demoMode: true,
    accounts: users.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      department: u.department,
    })),
  });
}));

authRouter.post('/login', authLoginRateLimiter, validateBody(loginSchema), asyncHandler(async (req, res) => {
  const { email, password, demoRole } = req.body as z.infer<typeof loginSchema>;

  let user;
  if (demoRole && !email) {
    const users = await repo.listUsers();
    const match = users.find(u => u.role === demoRole);
    if (match) user = await repo.findUserById(match.id);
  } else if (email) {
    user = await repo.findUserByEmail(email);
    if (!user || !password || !bcrypt.compareSync(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password', code: 'INVALID_CREDENTIALS' });
      return;
    }
  }

  if (!user) {
    res.status(400).json({ error: 'Provide email and password or select a demoRole.', code: 'BAD_LOGIN_REQUEST' });
    return;
  }

  const publicUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
  };

  const token = signToken(publicUser);
  await repo.logAudit({
    user_id: user.id,
    user_role: user.role,
    action: 'USER_LOGIN',
    entity_type: 'user',
    entity_id: user.id,
    details: { method: demoRole ? 'demo-role-select' : 'password' },
  });

  res.json({ token, user: publicUser });
}));

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user, authenticated: true });
});

authRouter.get('/users', asyncHandler(async (_req, res) => {
  const users = await repo.listUsers();
  res.json({ users });
}));
