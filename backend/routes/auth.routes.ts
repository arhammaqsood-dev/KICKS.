import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import { type AuthenticatedRequest, requireAuth, signToken } from '../middleware/auth.ts';
import { getNextSequence } from '../models/Counter.ts';
import { PasswordResetToken } from '../models/PasswordResetToken.ts';
import { User, type UserDoc } from '../models/User.ts';
import {
  isSmtpConfigured,
  sendAccountVerificationEmail,
  sendPasswordResetTokenEmail,
} from '../services/email.service.ts';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const resetRequestCooldowns = new Map<number, number>();
const resetVerifyFailures = new Map<string, { count: number; lockedUntil: number }>();
const accountVerifyCooldowns = new Map<number, number>();
const accountVerifyFailures = new Map<number, { count: number; lockedUntil: number }>();
const adminAuthFailures = new Map<string, { count: number; lockedUntil: number }>();

function getLockoutRemainingMs(key: string): number {
  const record = adminAuthFailures.get(key);
  if (!record) return 0;
  const remaining = record.lockedUntil - Date.now();
  if (remaining <= 0 && record.lockedUntil > 0) {
    adminAuthFailures.delete(key);
    return 0;
  }
  return remaining > 0 ? remaining : 0;
}

function recordAdminAuthFailure(key: string): void {
  const existing = adminAuthFailures.get(key);
  const nextCount = (existing?.count ?? 0) + 1;
  adminAuthFailures.set(key, {
    count: nextCount,
    lockedUntil: nextCount >= 5 ? Date.now() + 15 * 60_000 : 0,
  });
}

async function findUserByIdentifier(rawIdentifier: string): Promise<UserDoc | null> {
  const trimmed = rawIdentifier.trim();
  if (!trimmed) return null;

  if (EMAIL_RE.test(trimmed)) {
    return User.findOne({ email: trimmed.toLowerCase() }).lean();
  }

  const idMatch = trimmed.match(/^#?(\d+)$/);
  if (idMatch) {
    const userId = Number(idMatch[1]);
    if (Number.isInteger(userId) && userId > 0) {
      return User.findOne({ id: userId }).lean();
    }
  }

  return null;
}

async function createResetTokenForUser(userId: number): Promise<string> {
  const rawToken = crypto.randomBytes(4).toString('hex').toUpperCase();
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  await PasswordResetToken.updateMany(
    { userId, usedAt: null },
    { $set: { usedAt: new Date() } },
  );

  await PasswordResetToken.create({
    userId,
    tokenHash,
    expiresAt: new Date(Date.now() + 15 * 60_000),
    usedAt: null,
  });

  return rawToken;
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function isValidAvatarUrl(url: string): boolean {
  if (url === '') return true;
  if (url.length > 700_000) return false;
  if (SAFE_DATA_IMAGE_RE.test(url)) return true;
  if (url.startsWith('https://') && url.length <= 1024) return true;
  return false;
}

function sanitizeUser(row: Partial<UserDoc> & { id: number; name: string; email: string; role: 'customer' | 'admin' }) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isVerified: Boolean(row.isVerified),
    avatarUrl: row.avatarUrl ?? '',
    bio: row.bio ?? '',
    phone: row.phone ?? '',
    defaultAddress: row.defaultAddress ?? '',
    city: row.city ?? '',
    postalCode: row.postalCode ?? '',
    preferredSize: row.preferredSize ?? 'PK 9',
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : undefined,
  };
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, city, password } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400).json({ error: 'Full name is required (at least 2 characters).' });
      return;
    }
    if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
      res.status(400).json({ error: 'A valid email address is required.' });
      return;
    }
    if (typeof phone !== 'string' || phone.trim().length < 6 || phone.trim().length > 30) {
      res.status(400).json({ error: 'A valid phone number is required.' });
      return;
    }
    if (typeof city !== 'string' || city.trim().length < 2 || city.trim().length > 60) {
      res.status(400).json({ error: 'City is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).select('id').lean();
    if (existing) {
      res.status(409).json({
        error: 'This email is already registered in our database. You are already signed up — please log in instead.',
        code: 'EMAIL_ALREADY_REGISTERED',
      });
      return;
    }

    const userId = await getNextSequence('users');
    const passwordHash = bcrypt.hashSync(password, 10);

    const created = await User.create({
      id: userId,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      city: city.trim(),
      passwordHash,
      role: 'customer',
      isVerified: false,
    });

    const token = signToken({
      userId: created.id,
      email: created.email,
      role: created.role,
      isVerified: false,
    });

    res.status(201).json({ token, user: sanitizeUser(created) });
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
      res.status(409).json({
        error: 'This email is already registered in our database. You are already signed up — please log in instead.',
        code: 'EMAIL_ALREADY_REGISTERED',
      });
      return;
    }
    res.status(500).json({ error: 'Could not register account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).lean();

    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      isVerified: Boolean(user.isVerified),
    });

    res.json({ token, user: sanitizeUser(user) });
  } catch {
    res.status(500).json({ error: 'Could not sign in.' });
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  if (req.user.userId === 0) {
    res.json({
      user: {
        id: 0,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isVerified: true,
        avatarUrl: '',
        bio: 'Store Administrator',
        phone: '',
        defaultAddress: '',
        city: '',
        postalCode: '',
        preferredSize: 'PK 9',
      },
    });
    return;
  }

  try {
    const row = await User.findOne({ id: req.user.userId }).lean();
    if (!row) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(row) });
  } catch {
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

router.put('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user?.userId;
  if (!userId || userId <= 0) {
    res.status(400).json({ error: 'Profile updates require a registered member account.' });
    return;
  }

  const { name, avatarUrl, bio, phone, defaultAddress, city, postalCode, preferredSize } = req.body ?? {};

  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    res.status(400).json({ error: 'Full name is required (2 to 80 characters).' });
    return;
  }
  if (typeof bio !== 'string' || bio.trim().length < 2 || bio.trim().length > 300) {
    res.status(400).json({ error: 'Bio is required (2 to 300 characters).' });
    return;
  }
  if (typeof phone !== 'string' || phone.trim().length < 6 || phone.trim().length > 30) {
    res.status(400).json({ error: 'A valid phone number is required.' });
    return;
  }
  if (typeof defaultAddress !== 'string' || defaultAddress.trim().length < 5 || defaultAddress.trim().length > 160) {
    res.status(400).json({ error: 'Street address is required (at least 5 characters).' });
    return;
  }
  if (typeof city !== 'string' || city.trim().length < 2 || city.trim().length > 60) {
    res.status(400).json({ error: 'City is required.' });
    return;
  }
  if (typeof postalCode !== 'string' || postalCode.trim().length < 3 || postalCode.trim().length > 20) {
    res.status(400).json({ error: 'Postal code is required.' });
    return;
  }
  if (typeof preferredSize !== 'string' || !preferredSize.trim()) {
    res.status(400).json({ error: 'Preferred size is required.' });
    return;
  }

  const cleanAvatar = typeof avatarUrl === 'string' ? avatarUrl.trim() : '';
  if (!isValidAvatarUrl(cleanAvatar)) {
    res.status(400).json({ error: 'Profile picture must be a valid PNG/JPG/WebP image under 500KB or an HTTPS URL.' });
    return;
  }

  try {
    const updated = await User.findOneAndUpdate(
      { id: userId },
      {
        $set: {
          name: name.trim(),
          avatarUrl: cleanAvatar,
          bio: bio.trim().slice(0, 300),
          phone: phone.trim().slice(0, 30),
          defaultAddress: defaultAddress.trim().slice(0, 160),
          city: city.trim().slice(0, 60),
          postalCode: postalCode.trim().slice(0, 20),
          preferredSize: preferredSize.trim().slice(0, 15),
        },
      },
      { new: true },
    ).lean();

    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    // Issue a fresh 1-hour JWT whenever the user edits their profile
    const freshToken = signToken({
      userId: updated.id,
      email: updated.email,
      role: updated.role,
      isVerified: Boolean(updated.isVerified),
    });

    res.json({ token: freshToken, user: sanitizeUser(updated) });
  } catch {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

router.post('/verify/request', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user?.userId;
  if (!userId || userId <= 0) {
    res.status(400).json({ error: 'Account verification applies to registered member accounts.' });
    return;
  }

  try {
    const user = await User.findOne({ id: userId }).select('id name email isVerified').lean();
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    if (user.isVerified) {
      res.json({
        ok: true,
        alreadyVerified: true,
        deliveryMode: 'smtp',
        email: user.email,
        memberId: user.id,
        message: 'Your account is already verified.',
      });
      return;
    }

    const now = Date.now();
    const lastSent = accountVerifyCooldowns.get(user.id) ?? 0;
    if (now - lastSent < 15_000) {
      res.status(429).json({ error: 'Please wait a few seconds before requesting another verification code.' });
      return;
    }
    accountVerifyCooldowns.set(user.id, now);

    const rawCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const codeHash = crypto.createHash('sha256').update(rawCode).digest('hex');

    await User.updateOne(
      { id: user.id },
      {
        $set: {
          verificationCodeHash: codeHash,
          verificationCodeExpiresAt: new Date(now + 15 * 60_000),
        },
      },
    );

    const emailResult = await sendAccountVerificationEmail({
      to: user.email,
      userName: user.name,
      userId: user.id,
      token: rawCode,
    });

    if (emailResult.mode === 'smtp') {
      res.json({
        ok: true,
        deliveryMode: 'smtp',
        email: user.email,
        memberId: user.id,
        message: `Verification code sent to ${user.email}. Enter it below to unlock your orders.`,
      });
      return;
    }

    res.json({
      ok: true,
      deliveryMode: 'preview',
      email: user.email,
      memberId: user.id,
      previewCode: rawCode,
      message: `SMTP email server is not configured yet. Use the verification code below for ${user.email} to verify your account.`,
    });
  } catch {
    res.status(502).json({ error: 'Could not generate account verification code.' });
  }
});

router.post('/verify/confirm', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user?.userId;
  if (!userId || userId <= 0) {
    res.status(400).json({ error: 'Account verification applies to registered member accounts.' });
    return;
  }

  const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  if (!rawCode || rawCode.length < 4 || rawCode.length > 32) {
    res.status(400).json({ error: 'Verification code is required.' });
    return;
  }

  const failureRecord = accountVerifyFailures.get(userId);
  if (failureRecord && Date.now() < failureRecord.lockedUntil) {
    res.status(429).json({ error: 'Too many invalid verification attempts. Please wait 15 minutes.' });
    return;
  }

  try {
    const user = await User.findOne({ id: userId }).lean();
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    if (user.isVerified) {
      const freshToken = signToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        isVerified: true,
      });
      res.json({
        ok: true,
        token: freshToken,
        user: sanitizeUser(user),
        message: 'Your account is verified.',
      });
      return;
    }

    if (
      !user.verificationCodeHash ||
      !user.verificationCodeExpiresAt ||
      new Date(user.verificationCodeExpiresAt).getTime() <= Date.now()
    ) {
      res.status(400).json({ error: 'Verification code is missing or expired. Please request a new code.' });
      return;
    }

    const submittedHash = crypto.createHash('sha256').update(rawCode).digest();
    const expectedHash = Buffer.from(user.verificationCodeHash, 'hex');

    if (submittedHash.length !== expectedHash.length || !crypto.timingSafeEqual(submittedHash, expectedHash)) {
      const nextCount = (failureRecord?.count ?? 0) + 1;
      accountVerifyFailures.set(userId, {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? Date.now() + 15 * 60_000 : 0,
      });
      res.status(400).json({ error: 'Incorrect verification code. Please check and try again.' });
      return;
    }

    accountVerifyFailures.delete(userId);

    const updated = await User.findOneAndUpdate(
      { id: userId },
      {
        $set: {
          isVerified: true,
          verificationCodeHash: null,
          verificationCodeExpiresAt: null,
        },
      },
      { new: true },
    ).lean();

    if (!updated) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const freshToken = signToken({
      userId: updated.id,
      email: updated.email,
      role: updated.role,
      isVerified: true,
    });

    res.json({
      ok: true,
      token: freshToken,
      user: sanitizeUser(updated),
      message: 'Account verified. You can now view your orders.',
    });
  } catch {
    res.status(500).json({ error: 'Could not verify account.' });
  }
});

router.get('/admin-status', async (_req, res) => {
  try {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
    const adminCount = await User.countDocuments({ role: 'admin' });
    res.json({
      hasAdmin: adminCount > 0,
      envPasscodeConfigured: envPasscode.length > 0,
    });
  } catch {
    res.status(500).json({ error: 'Could not check admin status.' });
  }
});

router.post('/claim-admin', async (req, res) => {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
  if (envPasscode.length > 0) {
    res.status(403).json({ error: 'Admin access is configured via server passcode.' });
    return;
  }

  const { name, email, password } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Admin name must be at least 2 characters.' });
    return;
  }
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid admin email.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount > 0) {
      res.status(409).json({ error: 'Store admin has already been claimed. Please sign in.' });
      return;
    }

    const existingEmail = await User.findOne({ email: normalizedEmail }).select('id').lean();
    if (existingEmail) {
      res.status(409).json({ error: 'That email is already registered as a customer. Use a different admin email.' });
      return;
    }

    const userId = await getNextSequence('users');
    const passwordHash = bcrypt.hashSync(password, 10);

    const created = await User.create({
      id: userId,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'admin',
      isVerified: true,
    });

    const token = signToken({
      userId: created.id,
      email: created.email,
      role: 'admin',
      isVerified: true,
    });

    res.status(201).json({ token, user: sanitizeUser(created) });
  } catch {
    res.status(500).json({ error: 'Could not claim admin account.' });
  }
});

router.post('/admin-login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const attemptKey = `admin-login:${req.ip ?? 'unknown'}:${normalizedEmail}`;
    const remainingMs = getLockoutRemainingMs(attemptKey);
    if (remainingMs > 0) {
      const mins = Math.ceil(remainingMs / 60_000);
      res.status(429).json({ error: `Too many failed admin sign-in attempts. Try again in ${mins} minute(s).` });
      return;
    }

    const user = await User.findOne({ email: normalizedEmail }).lean();

    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      recordAdminAuthFailure(attemptKey);
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }

    if (user.role !== 'admin') {
      recordAdminAuthFailure(attemptKey);
      res.status(403).json({ error: 'Access denied. This account does not have Store Admin privileges.' });
      return;
    }

    adminAuthFailures.delete(attemptKey);

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: 'admin',
      isVerified: true,
    });

    res.json({ token, user: sanitizeUser(user) });
  } catch {
    res.status(500).json({ error: 'Could not verify admin login.' });
  }
});

router.post('/admin-passcode', (req, res) => {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
  if (envPasscode.length === 0) {
    res.status(400).json({ error: 'Server admin passcode is not configured.' });
    return;
  }

  const attemptKey = `admin-passcode:${req.ip ?? 'unknown'}`;
  const remainingMs = getLockoutRemainingMs(attemptKey);
  if (remainingMs > 0) {
    const mins = Math.ceil(remainingMs / 60_000);
    res.status(429).json({ error: `Too many incorrect passcode attempts. Try again in ${mins} minute(s).` });
    return;
  }

  const { passcode } = req.body ?? {};
  if (typeof passcode !== 'string' || passcode.length === 0) {
    res.status(400).json({ error: 'Passcode is required.' });
    return;
  }

  const expectedHash = crypto.createHash('sha256').update(envPasscode).digest();
  const submittedHash = crypto.createHash('sha256').update(passcode).digest();

  if (!crypto.timingSafeEqual(expectedHash, submittedHash)) {
    recordAdminAuthFailure(attemptKey);
    res.status(401).json({ error: 'Incorrect admin passcode.' });
    return;
  }

  adminAuthFailures.delete(attemptKey);

  const token = signToken({
    userId: 0,
    email: 'admin@kicks.store',
    role: 'admin',
    isVerified: true,
  });

  res.json({
    token,
    user: {
      id: 0,
      name: 'Store Admin',
      email: 'admin@kicks.store',
      role: 'admin' as const,
      isVerified: true,
    },
  });
});

// Logged-in user: guide via Member ID & Email and send verification token
router.post('/me/request-password-reset', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user?.userId;
  if (!userId || userId <= 0) {
    res.status(400).json({ error: 'Password reset via email is only available for registered member accounts.' });
    return;
  }

  try {
    const user = await User.findOne({ id: userId }).select('id name email').lean();
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const now = Date.now();
    const lastRequested = resetRequestCooldowns.get(user.id) ?? 0;
    if (now - lastRequested < 15_000) {
      res.status(429).json({ error: 'Please wait a few seconds before requesting another verification token.' });
      return;
    }
    resetRequestCooldowns.set(user.id, now);

    const rawToken = await createResetTokenForUser(user.id);

    const emailResult = await sendPasswordResetTokenEmail({
      to: user.email,
      userName: user.name,
      userId: user.id,
      token: rawToken,
    });

    if (emailResult.mode === 'smtp') {
      res.json({
        ok: true,
        deliveryMode: 'smtp',
        email: user.email,
        memberId: user.id,
        message: `Verification token sent to ${user.email}. Enter it below to save your new password.`,
      });
      return;
    }

    res.json({
      ok: true,
      deliveryMode: 'preview',
      email: user.email,
      memberId: user.id,
      previewToken: rawToken,
      message: `SMTP email server is not configured yet. Use your verification token below for ${user.email} (Member ID #${user.id}).`,
    });
  } catch {
    res.status(502).json({
      error: 'Could not deliver the verification email. Please verify your SMTP configuration.',
    });
  }
});

// Unauthenticated Forgot Password: accepts Email or Member ID (#ID)
router.post('/forgot-password', async (req, res) => {
  const rawIdentifier =
    typeof req.body?.identifier === 'string'
      ? req.body.identifier
      : typeof req.body?.email === 'string'
        ? req.body.email
        : '';

  if (!rawIdentifier.trim()) {
    res.status(400).json({ error: 'Please enter your registered email address or Member ID.' });
    return;
  }

  try {
    const user = await findUserByIdentifier(rawIdentifier);
    if (user) {
      const now = Date.now();
      const lastRequested = resetRequestCooldowns.get(user.id) ?? 0;
      if (now - lastRequested >= 15_000) {
        resetRequestCooldowns.set(user.id, now);
        const rawToken = await createResetTokenForUser(user.id);
        try {
          await sendPasswordResetTokenEmail({
            to: user.email,
            userName: user.name,
            userId: user.id,
            token: rawToken,
          });
        } catch {
          // Do not leak delivery details or user existence to unauthenticated callers
        }
      }
    }
  } catch {
    // Do not leak internal errors
  }

  res.json({
    ok: true,
    smtpConfigured: isSmtpConfigured(),
    message: isSmtpConfigured()
      ? 'If an account matches that email or Member ID, a verification token has been sent to your email.'
      : 'Reset token generated. Note: Configure SMTP settings in Server Secrets for live inbox delivery, or sign in to reset from Member Profile.',
  });
});

// Verify token & save new password in MongoDB
router.post('/reset-password', async (req, res) => {
  const rawIdentifier =
    typeof req.body?.identifier === 'string'
      ? req.body.identifier
      : typeof req.body?.email === 'string'
        ? req.body.email
        : '';
  const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim().toUpperCase() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!rawIdentifier.trim()) {
    res.status(400).json({ error: 'Email or Member ID is required.' });
    return;
  }
  if (!rawToken || rawToken.length < 4 || rawToken.length > 32) {
    res.status(400).json({ error: 'Please enter the verification token.' });
    return;
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
    return;
  }

  const attemptKey = rawIdentifier.trim().toLowerCase();
  const failureRecord = resetVerifyFailures.get(attemptKey);
  if (failureRecord && Date.now() < failureRecord.lockedUntil) {
    res.status(429).json({ error: 'Too many invalid attempts. Please wait 15 minutes or request a new token.' });
    return;
  }

  try {
    const user = await findUserByIdentifier(rawIdentifier);
    if (!user) {
      res.status(400).json({ error: 'Invalid or expired verification token.' });
      return;
    }

    const tokenDoc = await PasswordResetToken.findOne({
      userId: user.id,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .lean();

    if (!tokenDoc) {
      res.status(400).json({ error: 'Verification token is invalid or has expired. Please request a new one.' });
      return;
    }

    const submittedHash = crypto.createHash('sha256').update(rawToken).digest();
    const expectedHash = Buffer.from(tokenDoc.tokenHash, 'hex');

    if (submittedHash.length !== expectedHash.length || !crypto.timingSafeEqual(submittedHash, expectedHash)) {
      const nextCount = (failureRecord?.count ?? 0) + 1;
      resetVerifyFailures.set(attemptKey, {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? Date.now() + 15 * 60_000 : 0,
      });
      res.status(400).json({ error: 'Incorrect verification token. Please check and try again.' });
      return;
    }

    const newPasswordHash = bcrypt.hashSync(newPassword, 10);
    await User.updateOne({ id: user.id }, { $set: { passwordHash: newPasswordHash } });
    await PasswordResetToken.updateMany({ userId: user.id, usedAt: null }, { $set: { usedAt: new Date() } });

    resetVerifyFailures.delete(attemptKey);

    const freshToken = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      isVerified: Boolean(user.isVerified),
    });

    res.json({
      ok: true,
      token: freshToken,
      user: sanitizeUser(user),
      message: 'Your new password has been verified and saved.',
    });
  } catch {
    res.status(500).json({ error: 'Could not reset password.' });
  }
});

export default router;
