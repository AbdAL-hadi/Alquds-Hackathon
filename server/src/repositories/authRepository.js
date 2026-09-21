import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  normalizeEmail,
  sessionExpiry,
  verifyPassword,
} from '../services/authService.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LANGUAGE_VALUES = ['ar', 'en'];

function id(value) {
  return value == null ? null : String(value);
}

export function presentUser(user) {
  const role = user.role || 'user';
  const guideProfile = user.guideProfile;
  return {
    id: id(user._id || user.id),
    name: user.name || user.displayName,
    displayName: user.displayName || user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || null,
    preferredLanguage: user.preferredLanguage || 'ar',
    role,
    ...(role === 'tour_guide' && guideProfile ? { guideProfile: {
      publicName: guideProfile.publicName,
      bio: guideProfile.bio,
      languages: guideProfile.languages || [],
      profilePhotoUrl: guideProfile.profilePhotoUrl,
      yearsOfExperience: guideProfile.yearsOfExperience,
      certification: guideProfile.certification,
      verificationStatus: guideProfile.verificationStatus,
    } } : {}),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function registrationErrors({ displayName, email, password }) {
  const errors = [];
  if (typeof displayName !== 'string' || displayName.trim().length < 2 || displayName.trim().length > 80) {
    errors.push({ field: 'displayName', message: 'Display name must be between 2 and 80 characters' });
  }
  const normalizedEmail = normalizeEmail(email);
  if (!EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 254) {
    errors.push({ field: 'email', message: 'Email must be valid' });
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    errors.push({ field: 'password', message: 'Password must be between 8 and 128 characters' });
  }
  return errors;
}

function profileErrors({ displayName, preferredLanguage }) {
  const errors = [];
  if (displayName !== undefined && (typeof displayName !== 'string' || displayName.trim().length < 2 || displayName.trim().length > 80)) {
    errors.push({ field: 'displayName', message: 'Display name must be between 2 and 80 characters' });
  }
  if (preferredLanguage !== undefined && !LANGUAGE_VALUES.includes(preferredLanguage)) {
    errors.push({ field: 'preferredLanguage', message: 'Preferred language is invalid' });
  }
  return errors;
}

function objectIdValues(values = []) {
  const seen = new Set();
  return values.filter(value => {
    const valueId = id(value);
    if (!valueId || seen.has(valueId)) return false;
    seen.add(valueId);
    return true;
  });
}

async function claimGuestData(models, userId, sessionId) {
  if (!sessionId || !userId) return { journeys: 0, trips: 0, passport: false };
  const { Journey, Trip, Passport } = models;
  const journeyResult = await Journey.updateMany(
    { sessionId, $or: [{ userId: null }, { userId: { $exists: false } }] },
    { $set: { userId }, $unset: { sessionId: 1 } },
  );
  const tripResult = Trip ? await Trip.updateMany(
    { sessionId, $or: [{ userId: null }, { userId: { $exists: false } }] },
    { $set: { userId }, $unset: { sessionId: 1 } },
  ) : { modifiedCount: 0 };

  const guestPassport = await Passport.findOne({
    identityKey: `session:${sessionId}`,
    sessionId,
    $or: [{ userId: null }, { userId: { $exists: false } }],
  });
  if (!guestPassport) return { journeys: journeyResult.modifiedCount || 0, trips: tripResult.modifiedCount || 0, passport: false };

  const userIdentityKey = `user:${userId}`;
  const userPassport = await Passport.findOne({ identityKey: userIdentityKey });
  if (!userPassport) {
    guestPassport.identityKey = userIdentityKey;
    guestPassport.userId = userId;
    guestPassport.sessionId = null;
    await guestPassport.save();
    return { journeys: journeyResult.modifiedCount || 0, trips: tripResult.modifiedCount || 0, passport: true };
  }

  const existingStampKeys = new Set((userPassport.stamps || []).map(stamp => stamp.key));
  for (const stamp of guestPassport.stamps || []) {
    if (!existingStampKeys.has(stamp.key)) {
      userPassport.stamps.push(stamp.toObject ? stamp.toObject() : stamp);
      existingStampKeys.add(stamp.key);
    }
  }
  userPassport.completedJourneyIds = objectIdValues([
    ...(userPassport.completedJourneyIds || []),
    ...(guestPassport.completedJourneyIds || []),
  ]);
  userPassport.visitedPlaceIds = objectIdValues([
    ...(userPassport.visitedPlaceIds || []),
    ...(guestPassport.visitedPlaceIds || []),
  ]);
  userPassport.completedChallengeIds = [...new Set([
    ...(userPassport.completedChallengeIds || []),
    ...(guestPassport.completedChallengeIds || []),
  ])];
  userPassport.completedJourneysCount = userPassport.completedJourneyIds.length;
  await userPassport.save();
  await guestPassport.deleteOne();
  return { journeys: journeyResult.modifiedCount || 0, trips: tripResult.modifiedCount || 0, passport: true };
}

export function createAuthRepository(models) {
  const { User, UserSession } = models;
  return Object.freeze({
    async register({ displayName, email, password, sessionId } = {}) {
      const errors = registrationErrors({ displayName, email, password });
      if (errors.length) return { error: 'INVALID_INPUT', details: errors };
      const normalizedEmail = normalizeEmail(email);
      if (await User.exists({ normalizedEmail })) return { error: 'EMAIL_EXISTS' };

      try {
        const user = await User.create({
          name: displayName.trim(),
          displayName: displayName.trim(),
          email: normalizedEmail,
          normalizedEmail,
          passwordHash: await hashPassword(password),
          preferredLanguage: 'ar',
          role: 'user',
        });
        await claimGuestData(models, id(user._id), sessionId);
        return { data: presentUser(user.toObject()) };
      } catch (error) {
        if (error?.code === 11000) return { error: 'EMAIL_EXISTS' };
        throw error;
      }
    },

    async login({ email, password } = {}) {
      const normalizedEmail = normalizeEmail(email);
      if (!EMAIL_PATTERN.test(normalizedEmail) || typeof password !== 'string') return { error: 'INVALID_CREDENTIALS' };
      const user = await User.findOne({ normalizedEmail }).select('+passwordHash').lean();
      if (!user || !(await verifyPassword(password, user.passwordHash))) return { error: 'INVALID_CREDENTIALS' };
      return { data: presentUser(user) };
    },

    async createSession(userId) {
      const token = createSessionToken();
      await UserSession.create({ userId, tokenHash: hashSessionToken(token), expiresAt: sessionExpiry() });
      return token;
    },

    async getUserBySessionToken(token) {
      if (!token) return null;
      const session = await UserSession.findOne({ tokenHash: hashSessionToken(token), expiresAt: { $gt: new Date() } }).lean();
      if (!session) return null;
      const user = await User.findById(session.userId).lean();
      return user ? presentUser(user) : null;
    },

    async deleteSession(token) {
      if (token) await UserSession.deleteOne({ tokenHash: hashSessionToken(token) });
    },

    async updateProfile(userId, payload = {}) {
      const errors = profileErrors(payload);
      if (errors.length) return { error: 'INVALID_INPUT', details: errors };
      const updates = {};
      if (payload.displayName !== undefined) {
        updates.displayName = payload.displayName.trim();
        updates.name = payload.displayName.trim();
      }
      if (payload.preferredLanguage !== undefined) updates.preferredLanguage = payload.preferredLanguage;
      if (payload.avatarUrl !== undefined) updates.avatarUrl = payload.avatarUrl || null;
      const user = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true, runValidators: true }).lean();
      return user ? { data: presentUser(user) } : { error: 'NOT_FOUND' };
    },

    claimGuestData(userId, sessionId) {
      return claimGuestData(models, userId, sessionId);
    },
  });
}
