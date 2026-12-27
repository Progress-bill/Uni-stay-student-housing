import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { v2 as cloudinary } from 'cloudinary';
import { pool, withTransaction } from './db/pool.js';
import {
  cleanPhone,
  isPhoneMatch,
  sanitizeUser,
  mapUserRow,
  mapApplicationRow,
  mapDeleteRequestRow,
  mapCredentialAlertRow,
  mapSupportTicketRow,
  getAllUsers,
  findUserById,
  findUserByToken,
  findUserByTokenOrId,
  findUserByPhone,
  reactivateUserSuspension,
  getAllListings,
  getListingById,
  getListingMediaRows,
  findDuplicateListing,
  createListingWithMedia
} from './db/queries.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Configure Cloudinary strictly from environment variables for 3-part video/image uploads
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME?.trim() || '';
const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY?.trim() || '';
const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET?.trim() || '';

const isCloudinaryConfigured = Boolean(
  CLOUDINARY_CLOUD_NAME &&
  CLOUDINARY_API_KEY &&
  CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true
  });
  console.log(`[Cloudinary] Media storage connected to cloud: ${CLOUDINARY_CLOUD_NAME}`);
} else {
  console.log('[Cloudinary] Missing credentials, using local disk uploads.');
}

// Cloudinary media upload helper — strictly for video and image assets (returns url + publicId)
const TRANSIENT_NET_CODES = new Set(['ECONNRESET', 'ETIMEDOUT', 'EPIPE', 'EAI_AGAIN', 'ENOTFOUND']);

const uploadFileToCloudinary = async (localFilePath, resourceType = 'image', folder = 'unistay_rooms') => {
  if (!['video', 'image'].includes(resourceType)) {
    throw new Error(`Unsupported Cloudinary media resourceType: ${resourceType}`);
  }
  if (!isCloudinaryConfigured || !fs.existsSync(localFilePath)) {
    return null;
  }

  const uploadOptions = {
    resource_type: resourceType,
    folder,
    timeout: 600000
  };

  if (resourceType === 'video') {
    // Do NOT pass synchronous delivery transforms (audio_codec/quality/fetch_format) during upload_large:
    // Cloudinary Free tier rejects synchronous transcoding on larger videos, and optimizeVideoUrl()
    // already applies /ac_none,q_auto/ cleanly at delivery time.
    uploadOptions.chunk_size = 20 * 1024 * 1024; // 20MB chunks cut round-trips by >3x on large videos
  }

  const maxAttempts = 3;
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const uploadResult = resourceType === 'video'
        ? await new Promise((resolve, reject) => {
            cloudinary.uploader.upload_large(localFilePath, uploadOptions, (err, result) => {
              if (err) return reject(err);
              resolve(result);
            });
          })
        : await cloudinary.uploader.upload(localFilePath, uploadOptions);

      // Remove local temp file after cloud upload succeeds
      try {
        if (fs.existsSync(localFilePath)) {
          fs.unlinkSync(localFilePath);
        }
      } catch (e) {
        console.warn('Could not remove temporary local upload:', e.message);
      }

      return {
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id || null,
        resourceType: uploadResult.resource_type || resourceType
      };
    } catch (err) {
      lastError = err;
      const errCode = err?.code || err?.error?.code;
      const isTransient = TRANSIENT_NET_CODES.has(errCode) || err?.http_code === 499 || err?.http_code >= 500;
      console.error(`[Cloudinary] Upload attempt ${attempt}/${maxAttempts} failed for ${path.basename(localFilePath)}:`, err?.message || errCode || err);
      if (attempt < maxAttempts && isTransient) {
        await new Promise((r) => setTimeout(r, attempt * 1500));
        continue;
      }
      break;
    }
  }
  const errMsg = lastError?.message || lastError?.error?.message || 'Cloudinary upload failed';
  throw new Error(errMsg);
};

// Automatically ensure Cloudinary video URLs deliver without audio (ac_none) and optimized (q_auto)
const optimizeVideoUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (url.includes('cloudinary.com') && url.includes('/video/upload/') && !url.includes('/ac_none')) {
    return url.replace('/video/upload/', '/video/upload/ac_none,q_auto/');
  }
  return url;
};

// Parse resource type and clean public ID from any Cloudinary URL (handling transformations and versions)
const parseCloudinaryUrl = (url) => {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) return null;
  try {
    const cleanUrl = url.split('?')[0].split('#')[0];
    const match = cleanUrl.match(/cloudinary\.com\/[^/]+\/(image|video)\/upload\/(.+)$/);
    if (!match) return null;

    const resourceType = match[1];
    const pathAfterUpload = match[2];

    const versionMatch = pathAfterUpload.match(/(?:^|\/)v\d+\/(.+)$/);
    let publicIdWithExt = '';
    if (versionMatch) {
      publicIdWithExt = versionMatch[1];
    } else {
      const parts = pathAfterUpload.split('/');
      const cleanParts = [];
      let foundContent = false;
      for (const part of parts) {
        if (!foundContent && (part.includes(',') || /^[a-z]{1,2}_/.test(part))) {
          continue;
        }
        foundContent = true;
        cleanParts.push(part);
      }
      publicIdWithExt = cleanParts.join('/');
    }

    const publicId = publicIdWithExt.replace(/\.[a-zA-Z0-9]+$/, '');

    return {
      resourceType,
      publicId
    };
  } catch (err) {
    console.error('Error parsing Cloudinary URL:', err);
    return null;
  }
};

class MediaPurgeError extends Error {
  constructor(message, { statusCode = 502, failedAssets = [] } = {}) {
    super(message);
    this.name = 'MediaPurgeError';
    this.statusCode = statusCode;
    this.failedAssets = failedAssets;
  }
}

const isAdminRole = (role) => role === 'admin' || role === 'super_admin';

// Strictly delete a single video or image asset from Cloudinary (prefers stored public_id from listing_media; falls back to URL parsing).
// Succeeds on result === 'ok' or 'not found' (404). Throws MediaPurgeError on auth/5xx/network failures so DB deletion aborts instead of orphaning cloud files.
const deleteFromCloudinaryStrict = async (target) => {
  if (!target) return { outcome: 'skipped' };

  const url = typeof target === 'string' ? target : target.url;
  const storedPublicId = typeof target === 'object' ? (target.publicId || target.public_id || null) : null;
  const storedResourceType = typeof target === 'object' ? (target.mediaKind || target.media_kind || null) : null;

  // Handle local uploaded files (/uploads/videos/... or /uploads/images/...)
  if (url && typeof url === 'string' && url.startsWith('/uploads/')) {
    const localPath = path.join(__dirname, '..', 'public', url);
    if (fs.existsSync(localPath)) {
      try {
        fs.unlinkSync(localPath);
        console.log(`[Storage] Deleted local media file: ${localPath}`);
        return { outcome: 'deleted_local', path: url };
      } catch (err) {
        console.error(`[Storage] Failed to delete local media file ${localPath}:`, err.message);
        throw new MediaPurgeError(`Failed to delete local media file: ${err.message}`, {
          statusCode: 500,
          failedAssets: [{ url, reason: err.message }]
        });
      }
    }
    return { outcome: 'not_found_local', path: url };
  }

  // Parse public_id and resource_type from Cloudinary URL if not stored in listing_media
  let publicId = storedPublicId;
  let resourceType = storedResourceType;
  const isCloudinaryAsset = Boolean(publicId) || Boolean(url && typeof url === 'string' && url.includes('cloudinary.com'));

  if (!isCloudinaryAsset) {
    // External non-Cloudinary placeholder (e.g., default stock cover image)
    return { outcome: 'skipped_external', url };
  }

  if ((!publicId || !resourceType) && url && typeof url === 'string' && url.includes('cloudinary.com')) {
    const parsed = parseCloudinaryUrl(url);
    if (parsed) {
      publicId = publicId || parsed.publicId;
      resourceType = resourceType || parsed.resourceType;
    }
  }

  if (!publicId) {
    console.warn(`[Cloudinary] Could not parse public_id from Cloudinary URL: ${url}`);
    throw new MediaPurgeError('Could not determine Cloudinary public_id for listing media asset.', {
      statusCode: 502,
      failedAssets: [{ url, reason: 'unparseable_public_id' }]
    });
  }

  if (!isCloudinaryConfigured) {
    throw new MediaPurgeError('Cloudinary credentials are not configured; aborting delete to prevent orphaned cloud media.', {
      statusCode: 503,
      failedAssets: [{ publicId, url, reason: 'cloudinary_not_configured' }]
    });
  }

  const effectiveType = ['video', 'image'].includes(resourceType) ? resourceType : 'image';
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await cloudinary.uploader.destroy(publicId, {
        resource_type: effectiveType,
        invalidate: true
      });
      const result = String(res?.result || '').toLowerCase();
      console.log(`[Cloudinary] Destroy "${publicId}" (${effectiveType}) -> result: ${result || 'unknown'}`);

      if (result === 'ok') {
        return { outcome: 'deleted', publicId, resourceType: effectiveType };
      }
      if (result === 'not found') {
        return { outcome: 'not_found', publicId, resourceType: effectiveType };
      }

      throw new MediaPurgeError(
        `Cloudinary destroy returned unexpected result "${res?.result}" for ${publicId}.`,
        {
          statusCode: 502,
          failedAssets: [{ publicId, resourceType: effectiveType, result: res?.result }]
        }
      );
    } catch (err) {
      if (err instanceof MediaPurgeError) {
        throw err;
      }
      const httpCode = Number(err?.http_code || err?.error?.http_code || 0);
      const errMsg = String(err?.message || err?.error?.message || 'Cloudinary API error');
      const errCode = err?.code || err?.error?.code;

      // 404 / Not Found means asset is already deleted on Cloudinary — safe to proceed
      if (httpCode === 404 || errMsg.toLowerCase().includes('not found')) {
        console.log(`[Cloudinary] Asset "${publicId}" (${effectiveType}) already not found (404).`);
        return { outcome: 'not_found', publicId, resourceType: effectiveType };
      }

      const isTransient = TRANSIENT_NET_CODES.has(errCode);
      if (attempt < maxAttempts && isTransient) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }

      console.error(`[Cloudinary] Strict destroy FAILED for "${publicId}" (${effectiveType}):`, err);
      throw new MediaPurgeError(
        `Failed to delete media "${publicId}" from Cloudinary (${httpCode || errCode || 'error'}): ${errMsg}`,
        {
          statusCode: httpCode === 401 || httpCode === 403 ? 502 : (httpCode >= 500 ? 502 : 502),
          failedAssets: [{ publicId, resourceType: effectiveType, httpCode: httpCode || null, reason: errMsg }]
        }
      );
    }
  }
};

// Strictly collect and purge ALL media belonging to a room listing (listing_media rows + videoUrl/videoTree/images fallback).
// Aborts and throws MediaPurgeError on any non-404 Cloudinary error so DB rows are never deleted while cloud media remains orphaned.
const purgeListingMediaStrict = async (mediaRows = [], listing = null) => {
  const seenKeys = new Set();
  const targets = [];

  for (const row of mediaRows) {
    const parsedFromUrl = row.url ? parseCloudinaryUrl(row.url) : null;
    const resolvedPublicId = row.public_id || parsedFromUrl?.publicId || null;
    const resolvedKind = row.media_kind || parsedFromUrl?.resourceType || null;
    const key = resolvedPublicId ? `pid:${resolvedKind || 'auto'}:${resolvedPublicId}` : `url:${row.url}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      targets.push({
        url: row.url,
        publicId: resolvedPublicId,
        mediaKind: resolvedKind
      });
    }
  }

  // Fallback for any URLs on the listing object not covered by listing_media rows
  if (listing) {
    const fallbackEntries = [
      { url: listing.videoUrl, mediaKind: 'video' },
      { url: listing.videoTree?.root?.url, mediaKind: 'video' },
      { url: listing.videoTree?.left?.url, mediaKind: 'video' },
      { url: listing.videoTree?.right?.url, mediaKind: 'video' },
      ...(Array.isArray(listing.images) ? listing.images.map(url => ({ url, mediaKind: 'image' })) : [])
    ].filter(entry => Boolean(entry.url));

    for (const entry of fallbackEntries) {
      const parsed = parseCloudinaryUrl(entry.url);
      const resolvedPublicId = parsed?.publicId || null;
      const resolvedKind = parsed?.resourceType || entry.mediaKind;
      const key = resolvedPublicId ? `pid:${resolvedKind}:${resolvedPublicId}` : `url:${entry.url}`;
      const alreadyCovered = seenKeys.has(key) || targets.some(t => t.url === entry.url);
      if (!alreadyCovered) {
        seenKeys.add(key);
        targets.push({
          url: entry.url,
          publicId: resolvedPublicId,
          mediaKind: resolvedKind
        });
      }
    }
  }

  const outcomes = [];
  for (const target of targets) {
    const res = await deleteFromCloudinaryStrict(target);
    outcomes.push(res);
  }

  return {
    totalChecked: targets.length,
    deletedCount: outcomes.filter(o => o.outcome === 'deleted' || o.outcome === 'deleted_local').length,
    notFoundCount: outcomes.filter(o => o.outcome === 'not_found' || o.outcome === 'not_found_local').length,
    outcomes
  };
};

// Ensure local temporary upload directories exist (for multer staging before Cloudinary upload)
const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
const videoUploadsDir = path.join(uploadsDir, 'videos');
const imageUploadsDir = path.join(uploadsDir, 'images');

[uploadsDir, videoUploadsDir, imageUploadsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Setup multer for handling video & photo uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (file.mimetype.startsWith('video/')) {
      cb(null, videoUploadsDir);
    } else {
      cb(null, imageUploadsDir);
    }
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || '';
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024 // 500MB limit for high-res room video tours
  }
});

app.use(cors());
app.use(express.json());

// Serve static local uploads fallback
app.use('/uploads', express.static(uploadsDir));

// ==========================================
// SESSION & TOKEN REVOCATION SYSTEM (Neon Postgres)
// ==========================================

const generateSessionToken = (userId, version) => {
  const randomPart = Math.random().toString(36).substring(2, 12) + Math.random().toString(36).substring(2, 12);
  return `agt_sess_${userId}_v${version}_${Date.now()}_${randomPart}`;
};

const extractToken = (req) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }
  if (req.headers['x-session-token']) {
    return String(req.headers['x-session-token']).trim();
  }
  if (req.query && req.query.token) {
    return String(req.query.token).trim();
  }
  return null;
};

// Server-side Authorization Middleware:
// Validates token against Neon Postgres, detects suspension or removal, and enforces immediate revocation
const requireAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Please log in.'
      });
    }

    let tokenUserId = null;
    let tokenVersion = null;
    const match = token.match(/^agt_sess_(.+?)_v(\d+)_/);
    if (match) {
      tokenUserId = match[1];
      tokenVersion = Number(match[2]);
    }

    const user = await findUserByTokenOrId(token, tokenUserId);

    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'ACCOUNT_REMOVED',
        message: 'Your agent account has been removed by the Main Admin.'
      });
    }

    if (user.status === 'removed') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_REMOVED',
        message: 'Your agent account has been removed by the Main Admin.'
      });
    }

    if (user.role === 'agent' && user.status === 'suspended') {
      const now = new Date();
      const until = user.suspendedUntil ? new Date(user.suspendedUntil) : null;
      if (until && until > now) {
        return res.status(403).json({
          success: false,
          code: 'ACCOUNT_SUSPENDED',
          status: 'suspended',
          suspendedUntil: user.suspendedUntil,
          reason: user.suspensionReason || 'Violation of housing guidelines',
          message: `Your agent account is suspended until ${until.toLocaleString()}. Reason: ${user.suspensionReason || 'Violation of housing guidelines'}. Contact Main Admin (+91 9041543868).`
        });
      } else {
        await reactivateUserSuspension(user.id);
        user.status = 'active';
        delete user.suspendedUntil;
        delete user.suspensionReason;
        delete user.suspendedAt;
      }
    }

    if (user.sessionToken !== token || (tokenVersion !== null && Number(user.sessionVersion ?? 0) !== tokenVersion)) {
      return res.status(401).json({
        success: false,
        code: 'SESSION_REVOKED',
        message: 'This account was signed in elsewhere or its credentials were updated. Please sign in again.'
      });
    }

    if (user.sessionExpiresAt && Date.now() >= Number(user.sessionExpiresAt)) {
      return res.status(401).json({
        success: false,
        code: 'SESSION_EXPIRED',
        message: 'Your session expired. Sign in again to continue.'
      });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('[Auth] Middleware verification error:', err);
    res.status(500).json({
      success: false,
      code: 'AUTH_ERROR',
      message: 'Authentication verification failed.'
    });
  }
};

// Admin-only guard middleware
const requireAdmin = (req, res, next) => {
  requireAuth(req, res, () => {
    if (!isAdminRole(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_ONLY',
        message: 'Access restricted to Main Admin only.'
      });
    }
    next();
  });
};

// Optional auth resolver for role-based visibility (returns active admin/agent user or null)
const resolveOptionalAuthUser = async (req) => {
  const token = extractToken(req);
  if (!token) return null;

  const user = await findUserByToken(token);
  if (!user) return null;
  if (user.status === 'removed') return null;

  if (user.role === 'agent' && user.status === 'suspended') {
    const until = user.suspendedUntil ? new Date(user.suspendedUntil) : null;
    if (until && until > new Date()) {
      return null;
    }
  }

  if (user.sessionExpiresAt && Date.now() >= Number(user.sessionExpiresAt)) {
    return null;
  }

  return user;
};

// Helper: Determine whether a room is publicly available (not booked/occupied/reserved)
const isRoomAvailable = (room) => {
  if (!room) return false;
  if (room.isBooked === true) return false;
  const status = String(room.status || 'available').toLowerCase();
  return status === 'available';
};

// Helper: Sanitize private fields for unauthenticated public responses
const sanitizePublicListing = (room) => {
  const {
    landlordPhone: _lp,
    landlordName: _ln,
    agentPhone: _ap,
    uploaderRole: _ur,
    hasPendingDeleteRequest: _pd,
    ...publicRoom
  } = room;
  return publicRoom;
};

// Helper: Enrich listing with resolved uploader role & phone for authenticated Admin/Agent views
const enrichListingUploader = (room, usersList) => {
  const matchedUser = usersList.find(
    u => (room.agentId && u.id === room.agentId) || (room.agentPhone && isPhoneMatch(u.phone, room.agentPhone))
  );
  const resolvedPhone = room.agentPhone || matchedUser?.phone || '';
  const resolvedName = room.agentName || matchedUser?.name || '';
  const isAdminUploader = Boolean(
    matchedUser?.role === 'admin' ||
    room.agentId === 'user-admin-1' ||
    isPhoneMatch(resolvedPhone, '9041543868')
  );
  return {
    ...room,
    agentName: resolvedName,
    agentPhone: resolvedPhone,
    uploaderRole: isAdminUploader ? 'admin' : 'agent'
  };
};

// ==========================================
// 0. HEALTH CHECK ENDPOINTS (Read-only, zero mutations)
// ==========================================

// GET /healthz — Neon Postgres readiness check running SELECT 1 without mutating data
app.get('/healthz', async (req, res) => {
  try {
    await pool.query('SELECT 1 AS ok');
    res.status(200).json({
      status: 'ok',
      ok: true,
      database: 'neon-postgres',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('[Healthz] Database connectivity check failed:', err.message);
    res.status(503).json({
      status: 'error',
      ok: false,
      database: 'disconnected',
      timestamp: new Date().toISOString()
    });
  }
});

// GET /api/health
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1 AS ok');
    res.json({ status: 'ok', database: 'neon-postgres', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected', timestamp: new Date().toISOString() });
  }
});

// ==========================================
// 1. AUTHENTICATION ENDPOINTS (Phone-First, Neon Postgres)
// ==========================================

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { phone, password } = req.body || {};
    if (!phone || !password) {
      return res.status(400).json({ success: false, message: 'Phone number and password are required' });
    }

    const user = await findUserByPhone(phone);

    if (!user) {
      // Check if user is a pending or rejected agent applicant
      const appsRes = await pool.query(
        `SELECT id, full_name, phone, area, experience, password, status, reviewed_at, created_at
         FROM agent_applications
         ORDER BY created_at DESC`
      );
      const applicant = appsRes.rows.map(mapApplicationRow).find(a => isPhoneMatch(a.phone, phone));

      if (applicant) {
        if (applicant.status === 'pending') {
          return res.status(403).json({
            success: false,
            status: 'pending_approval',
            code: 'PENDING_APPROVAL',
            message: 'Waiting for Admin approval maximum time 2hrs. Your credentials are under review.'
          });
        } else if (applicant.status === 'rejected') {
          return res.status(403).json({
            success: false,
            status: 'rejected',
            code: 'APPLICATION_REJECTED',
            message: 'Your agent application was reviewed and not approved by Main Admin.'
          });
        }
      }

      return res.status(401).json({ success: false, message: 'Invalid phone number or password' });
    }

    if (user.status === 'removed') {
      return res.status(403).json({
        success: false,
        status: 'removed',
        code: 'ACCOUNT_REMOVED',
        message: 'This agent account has been removed by the Main Admin.'
      });
    }

    if (user.password !== password) {
      return res.status(401).json({ success: false, message: 'Invalid phone number or password' });
    }

    let effectiveStatus = user.status || 'active';
    let clearSuspension = false;

    if (user.role === 'agent' && user.status === 'suspended') {
      const now = new Date();
      const until = user.suspendedUntil ? new Date(user.suspendedUntil) : null;

      if (until && until > now) {
        return res.status(403).json({
          success: false,
          status: 'suspended',
          code: 'ACCOUNT_SUSPENDED',
          suspendedUntil: user.suspendedUntil,
          reason: user.suspensionReason || 'Violation of portal guidelines',
          message: `Your agent account is suspended until ${until.toLocaleString()}. Reason: ${user.suspensionReason || 'Violation of portal guidelines'}. Contact Main Admin (+91 9041543868).`
        });
      } else {
        effectiveStatus = 'active';
        clearSuspension = true;
      }
    }

    const newVersion = (Number(user.sessionVersion ?? user.tokenVersion ?? 0) || 0) + 1;
    const sessionToken = generateSessionToken(user.id, newVersion);
    const adminTtlMs = Number(process.env.ADMIN_SESSION_TTL_MS) || 30 * 60 * 1000;
    const agentTtlMs = Number(process.env.AGENT_SESSION_TTL_MS) || 24 * 60 * 60 * 1000;
    const sessionExpiresAt = Date.now() + (user.role === 'admin' ? adminTtlMs : agentTtlMs);

    const { rows } = await pool.query(
      `UPDATE users
       SET status = $2,
           suspended_until = CASE WHEN $3 THEN NULL ELSE suspended_until END,
           suspension_reason = CASE WHEN $3 THEN NULL ELSE suspension_reason END,
           suspended_at = CASE WHEN $3 THEN NULL ELSE suspended_at END,
           session_version = $4,
           session_token = $5,
           session_expires_at = $6,
           last_login_at = NOW()
       WHERE id = $1
       RETURNING id, name, phone, password, role, area, status,
                 suspended_until, suspension_reason, suspended_at, removed_at,
                 session_version, session_token, session_expires_at,
                 last_login_at, credentials_updated_at, previous_phones, created_at`,
      [user.id, effectiveStatus, clearSuspension, newVersion, sessionToken, sessionExpiresAt]
    );

    const updatedUser = mapUserRow(rows[0]);
    const safeUser = sanitizeUser(updatedUser);

    res.json({
      success: true,
      message: `Logged in as ${updatedUser.role === 'admin' ? 'Main Admin' : 'House Agent'}`,
      token: sessionToken,
      expiresAt: sessionExpiresAt,
      user: {
        ...safeUser,
        sessionVersion: newVersion,
        tokenVersion: newVersion
      }
    });
  } catch (err) {
    console.error('Error during login:', err);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

// GET /api/auth/verify-session
app.get('/api/auth/verify-session', requireAuth, (req, res) => {
  const safeUser = sanitizeUser(req.user);
  res.json({
    success: true,
    status: safeUser.status || 'active',
    expiresAt: req.user.sessionExpiresAt || null,
    user: safeUser
  });
});

// PATCH /api/admin/credentials (Main Admin self-service phone number & password update)
app.patch('/api/admin/credentials', requireAuth, async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only the Main Admin can update admin credentials.'
      });
    }

    const { currentPassword, newPhone, newPassword } = req.body || {};
    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password is required to update credentials.'
      });
    }

    const users = await getAllUsers();
    const adminUser = users.find((u) => u.id === req.user.id && u.role === 'admin');
    if (!adminUser) {
      return res.status(404).json({ success: false, message: 'Admin account not found.' });
    }

    if (adminUser.password !== currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.'
      });
    }

    const trimmedPhone = typeof newPhone === 'string' ? newPhone.trim() : '';
    const trimmedPassword = typeof newPassword === 'string' ? newPassword : '';

    const isChangingPhone = Boolean(trimmedPhone) && !isPhoneMatch(trimmedPhone, adminUser.phone);
    const isChangingPassword = Boolean(trimmedPassword);

    if (!isChangingPhone && !isChangingPassword) {
      return res.status(400).json({
        success: false,
        message: 'Enter a new phone number or a new password to update.'
      });
    }

    let nextPhone = adminUser.phone;
    let nextPassword = adminUser.password;

    if (isChangingPhone) {
      const digitsOnly = trimmedPhone.replace(/[^\d]/g, '');
      if (digitsOnly.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid phone number (at least 8 digits).'
        });
      }
      const duplicateUser = users.find(
        (u) => u.id !== adminUser.id && u.status !== 'removed' && isPhoneMatch(u.phone, trimmedPhone)
      );
      if (duplicateUser) {
        return res.status(409).json({
          success: false,
          message: 'That phone number is already used by another account.'
        });
      }
      nextPhone = trimmedPhone;
    }

    if (isChangingPassword) {
      if (trimmedPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters long.'
        });
      }
      nextPassword = trimmedPassword;
    }

    const newVersion = (Number(adminUser.sessionVersion ?? 0) || 0) + 1;
    const sessionToken = generateSessionToken(adminUser.id, newVersion);
    const adminTtlMs = Number(process.env.ADMIN_SESSION_TTL_MS) || 30 * 60 * 1000;
    const sessionExpiresAt = Date.now() + adminTtlMs;

    const { rows } = await pool.query(
      `UPDATE users
       SET phone = $2,
           password = $3,
           session_version = $4,
           session_token = $5,
           session_expires_at = $6,
           credentials_updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, phone, password, role, area, status,
                 suspended_until, suspension_reason, suspended_at, removed_at,
                 session_version, session_token, session_expires_at,
                 last_login_at, credentials_updated_at, previous_phones, created_at`,
      [adminUser.id, nextPhone, nextPassword, newVersion, sessionToken, sessionExpiresAt]
    );

    const safeUser = sanitizeUser(mapUserRow(rows[0]));
    const changedLabel =
      isChangingPhone && isChangingPassword
        ? 'Phone number and password'
        : isChangingPhone
        ? 'Phone number'
        : 'Password';

    res.json({
      success: true,
      message: `${changedLabel} updated successfully.`,
      token: sessionToken,
      expiresAt: sessionExpiresAt,
      user: {
        ...safeUser,
        sessionVersion: newVersion,
        tokenVersion: newVersion
      }
    });
  } catch (err) {
    console.error('Error updating admin credentials:', err);
    res.status(500).json({ success: false, message: 'Failed to update admin credentials.' });
  }
});

// PATCH /api/agent/credentials (House Agent self-service phone number & password update + Main Admin flag)
app.patch('/api/agent/credentials', requireAuth, async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'agent') {
      return res.status(403).json({
        success: false,
        message: 'Only House Agents can update agent credentials here.'
      });
    }

    const { currentPassword, newPhone, newPassword } = req.body || {};
    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password is required to update your credentials.'
      });
    }

    const users = await getAllUsers();
    const agentUser = users.find((u) => u.id === req.user.id && u.role === 'agent');
    if (!agentUser) {
      return res.status(404).json({ success: false, message: 'Agent account not found.' });
    }

    if (agentUser.password !== currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.'
      });
    }

    const trimmedPhone = typeof newPhone === 'string' ? newPhone.trim() : '';
    const trimmedPassword = typeof newPassword === 'string' ? newPassword : '';

    const previousPhone = agentUser.phone;
    const isChangingPhone = Boolean(trimmedPhone) && !isPhoneMatch(trimmedPhone, agentUser.phone);
    const isChangingPassword = Boolean(trimmedPassword);

    if (!isChangingPhone && !isChangingPassword) {
      return res.status(400).json({
        success: false,
        message: 'Enter a new phone number or a new password to update.'
      });
    }

    let nextPhone = agentUser.phone;
    let nextPassword = agentUser.password;
    let nextPreviousPhones = Array.isArray(agentUser.previousPhones) ? [...agentUser.previousPhones] : [];

    if (isChangingPhone) {
      const digitsOnly = trimmedPhone.replace(/[^\d]/g, '');
      if (digitsOnly.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid phone number (at least 8 digits).'
        });
      }
      const duplicateUser = users.find(
        (u) => u.id !== agentUser.id && u.status !== 'removed' && isPhoneMatch(u.phone, trimmedPhone)
      );
      if (duplicateUser) {
        return res.status(409).json({
          success: false,
          message: 'That phone number is already registered to another account.'
        });
      }
      nextPreviousPhones = Array.from(new Set([...nextPreviousPhones, previousPhone]));
      nextPhone = trimmedPhone;
    }

    if (isChangingPassword) {
      if (trimmedPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters long.'
        });
      }
      nextPassword = trimmedPassword;
    }

    const newVersion = (Number(agentUser.sessionVersion ?? 0) || 0) + 1;
    const sessionToken = generateSessionToken(agentUser.id, newVersion);
    const agentTtlMs = Number(process.env.AGENT_SESSION_TTL_MS) || 24 * 60 * 60 * 1000;
    const sessionExpiresAt = Date.now() + agentTtlMs;

    const alertId = `cred-alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const { updatedUserRow, createdAlertRow } = await withTransaction(async (client) => {
      const userUpdateRes = await client.query(
        `UPDATE users
         SET phone = $2,
             password = $3,
             previous_phones = $4::jsonb,
             session_version = $5,
             session_token = $6,
             session_expires_at = $7,
             credentials_updated_at = NOW()
         WHERE id = $1
         RETURNING id, name, phone, password, role, area, status,
                   suspended_until, suspension_reason, suspended_at, removed_at,
                   session_version, session_token, session_expires_at,
                   last_login_at, credentials_updated_at, previous_phones, created_at`,
        [agentUser.id, nextPhone, nextPassword, JSON.stringify(nextPreviousPhones), newVersion, sessionToken, sessionExpiresAt]
      );

      if (isChangingPhone) {
        await client.query(
          `UPDATE listings SET agent_phone = $1 WHERE agent_id = $2`,
          [nextPhone, agentUser.id]
        );
      }

      const alertRes = await client.query(
        `INSERT INTO credential_alerts (
           id, agent_id, agent_name, previous_phone, new_phone,
           changed_phone, changed_password, flagged_for_old_account_deletion, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, 'pending')
         RETURNING id, agent_id, agent_name, previous_phone, new_phone,
                   changed_phone, changed_password, flagged_for_old_account_deletion,
                   status, removed_records_count, resolved_at, created_at`,
        [
          alertId,
          agentUser.id,
          agentUser.name || 'House Agent',
          previousPhone,
          nextPhone,
          isChangingPhone,
          isChangingPassword
        ]
      );

      return { updatedUserRow: userUpdateRes.rows[0], createdAlertRow: alertRes.rows[0] };
    });

    const safeUser = sanitizeUser(mapUserRow(updatedUserRow));
    const newAlert = mapCredentialAlertRow(createdAlertRow);
    const changedLabel =
      isChangingPhone && isChangingPassword
        ? 'Phone number and password'
        : isChangingPhone
        ? 'Phone number'
        : 'Password';

    res.json({
      success: true,
      message: `${changedLabel} updated. Main Admin has been notified to review and delete previous account records.`,
      token: sessionToken,
      expiresAt: sessionExpiresAt,
      user: {
        ...safeUser,
        sessionVersion: newVersion,
        tokenVersion: newVersion
      },
      alert: newAlert
    });
  } catch (err) {
    console.error('Error updating agent credentials:', err);
    res.status(500).json({ success: false, message: 'Failed to update agent credentials.' });
  }
});

// GET /api/admin/credential-alerts
app.get('/api/admin/credential-alerts', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, agent_id, agent_name, previous_phone, new_phone,
              changed_phone, changed_password, flagged_for_old_account_deletion,
              status, removed_records_count, resolved_at, created_at
       FROM credential_alerts
       ORDER BY created_at DESC`
    );
    res.json({ success: true, data: rows.map(mapCredentialAlertRow) });
  } catch (err) {
    console.error('Error fetching credential alerts:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch credential alerts.' });
  }
});

// PATCH /api/admin/credential-alerts/:id
app.patch('/api/admin/credential-alerts/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body || {}; // 'delete_previous' | 'dismiss'
    if (!['delete_previous', 'dismiss'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid action. Use delete_previous or dismiss.' });
    }

    const alertLookup = await pool.query(
      `SELECT id, agent_id, agent_name, previous_phone, new_phone,
              changed_phone, changed_password, flagged_for_old_account_deletion,
              status, removed_records_count, resolved_at, created_at
       FROM credential_alerts
       WHERE id = $1
       LIMIT 1`,
      [id]
    );

    if (!alertLookup.rows[0]) {
      return res.status(404).json({ success: false, message: 'Credential alert not found.' });
    }

    const alert = mapCredentialAlertRow(alertLookup.rows[0]);
    let removedRecordsCount = 0;

    const updatedAlertRow = await withTransaction(async (client) => {
      if (action === 'delete_previous') {
        const usersRes = await client.query(
          `SELECT id, phone, role, previous_phones FROM users`
        );

        for (const u of usersRes.rows) {
          if (u.id === alert.agentId) {
            if (Array.isArray(u.previous_phones) && alert.previousPhone) {
              const filteredPrev = u.previous_phones.filter((p) => !isPhoneMatch(p, alert.previousPhone));
              if (filteredPrev.length !== u.previous_phones.length) {
                await client.query(
                  `UPDATE users SET previous_phones = $2::jsonb WHERE id = $1`,
                  [u.id, JSON.stringify(filteredPrev)]
                );
              }
            }
          } else if (u.role !== 'admin' && alert.previousPhone && isPhoneMatch(u.phone, alert.previousPhone)) {
            await client.query(`DELETE FROM users WHERE id = $1`, [u.id]);
            removedRecordsCount++;
          }
        }

        if (alert.previousPhone && !isPhoneMatch(alert.previousPhone, alert.newPhone)) {
          const appsRes = await client.query(`SELECT id, phone FROM agent_applications`);
          for (const a of appsRes.rows) {
            if (isPhoneMatch(a.phone, alert.previousPhone)) {
              await client.query(`DELETE FROM agent_applications WHERE id = $1`, [a.id]);
              removedRecordsCount++;
            }
          }
        }

        const updateRes = await client.query(
          `UPDATE credential_alerts
           SET status = 'cleaned',
               resolved_at = NOW(),
               removed_records_count = $2
           WHERE id = $1
           RETURNING id, agent_id, agent_name, previous_phone, new_phone,
                     changed_phone, changed_password, flagged_for_old_account_deletion,
                     status, removed_records_count, resolved_at, created_at`,
          [id, removedRecordsCount]
        );
        return updateRes.rows[0];
      }

      const updateRes = await client.query(
        `UPDATE credential_alerts
         SET status = 'dismissed',
             resolved_at = NOW()
         WHERE id = $1
         RETURNING id, agent_id, agent_name, previous_phone, new_phone,
                   changed_phone, changed_password, flagged_for_old_account_deletion,
                   status, removed_records_count, resolved_at, created_at`,
        [id]
      );
      return updateRes.rows[0];
    });

    const updatedAlert = mapCredentialAlertRow(updatedAlertRow);

    res.json({
      success: true,
      message:
        action === 'delete_previous'
          ? `Previous account records for ${alert.previousPhone} cleaned up and alert resolved.`
          : 'Credential change alert dismissed.',
      data: updatedAlert
    });
  } catch (err) {
    console.error('Error resolving credential alert:', err);
    res.status(500).json({ success: false, message: 'Failed to resolve credential alert.' });
  }
});

// GET /api/auth/users
app.get('/api/auth/users', async (req, res) => {
  try {
    const users = await getAllUsers();
    const safeUsers = users
      .filter(u => u.status !== 'removed')
      .map(sanitizeUser);
    res.json({ success: true, count: safeUsers.length, data: safeUsers });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
});

// ==========================================
// 2. BECOME A HOUSE AGENT (APPLICATIONS)
// ==========================================

// POST /api/agent-applications
app.post('/api/agent-applications', async (req, res) => {
  try {
    const { fullName, phone, area, experience, password } = req.body || {};

    if (!fullName || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Full name and phone number are required.'
      });
    }

    const cleanInput = cleanPhone(phone);
    if (cleanInput.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid phone number.'
      });
    }

    const existingUser = await findUserByPhone(phone);
    if (existingUser && existingUser.status !== 'removed') {
      return res.status(400).json({
        success: false,
        message: existingUser.role === 'admin'
          ? 'This phone number belongs to the Main Admin. Please sign in directly.'
          : 'An active House Agent account already exists for this phone number. Please sign in directly.'
      });
    }

    const appsRes = await pool.query(
      `SELECT id, full_name, phone, area, experience, password, status, reviewed_at, created_at
       FROM agent_applications
       ORDER BY created_at DESC`
    );
    const existingApp = appsRes.rows.map(mapApplicationRow).find(a => isPhoneMatch(a.phone, phone));

    if (existingApp) {
      if (existingApp.status === 'pending') {
        return res.status(400).json({
          success: false,
          message: 'An application with this phone number is already pending Main Admin review. Maximum review time: 2 hours.'
        });
      }

      const { rows } = await pool.query(
        `UPDATE agent_applications
         SET full_name = $2,
             phone = $3,
             area = $4,
             experience = $5,
             password = $6,
             status = 'pending',
             reviewed_at = NULL,
             created_at = NOW()
         WHERE id = $1
         RETURNING id, full_name, phone, area, experience, password, status, reviewed_at, created_at`,
        [
          existingApp.id,
          fullName.trim(),
          phone.trim(),
          (area || 'City Student Hub').trim(),
          (experience || 'Student PG Agent candidate').trim(),
          password || existingApp.password || 'agent123'
        ]
      );

      return res.status(200).json({
        success: true,
        message: 'Your application has been submitted for Main Admin approval. Waiting for Admin approval maximum time 2hrs.',
        data: mapApplicationRow(rows[0])
      });
    }

    const appId = `app-${Date.now()}`;
    const { rows } = await pool.query(
      `INSERT INTO agent_applications (id, full_name, phone, area, experience, password, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending')
       RETURNING id, full_name, phone, area, experience, password, status, reviewed_at, created_at`,
      [
        appId,
        fullName.trim(),
        phone.trim(),
        (area || 'City Student Hub').trim(),
        (experience || 'Student PG Agent candidate').trim(),
        password || 'agent123'
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Your application has been submitted successfully! Waiting for Admin approval maximum time 2hrs.',
      data: mapApplicationRow(rows[0])
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error submitting application', error: err.message });
  }
});

// GET /api/agent-applications
app.get('/api/agent-applications', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, full_name, phone, area, experience, password, status, reviewed_at, created_at
       FROM agent_applications
       ORDER BY created_at DESC`
    );
    const applications = rows.map(mapApplicationRow);
    res.json({ success: true, count: applications.length, data: applications });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching applications', error: err.message });
  }
});

// PATCH /api/agent-applications/:id (Main Admin accepts or rejects)
app.patch('/api/agent-applications/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body || {}; // 'approve' | 'reject'

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be "approve" or "reject"' });
    }

    const existingRes = await pool.query(
      `SELECT id, full_name, phone, area, experience, password, status, reviewed_at, created_at
       FROM agent_applications
       WHERE id = $1
       LIMIT 1`,
      [id]
    );

    if (!existingRes.rows[0]) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const nextStatus = action === 'approve' ? 'approved' : 'rejected';

    const updatedAppRow = await withTransaction(async (client) => {
      const appUpdate = await client.query(
        `UPDATE agent_applications
         SET status = $2, reviewed_at = NOW()
         WHERE id = $1
         RETURNING id, full_name, phone, area, experience, password, status, reviewed_at, created_at`,
        [id, nextStatus]
      );
      const row = appUpdate.rows[0];
      const application = mapApplicationRow(row);

      const allUsersRes = await client.query(`SELECT id, phone, role FROM users`);
      const matchedUser = allUsersRes.rows.find(u => isPhoneMatch(u.phone, application.phone));

      if (action === 'approve') {
        if (matchedUser) {
          await client.query(
            `UPDATE users
             SET role = CASE WHEN role = 'admin' THEN 'admin' ELSE 'agent' END,
                 name = $2,
                 password = COALESCE(NULLIF($3, ''), password),
                 area = COALESCE(NULLIF($4, ''), area),
                 status = 'active',
                 removed_at = NULL
             WHERE id = $1`,
            [matchedUser.id, application.fullName, application.password || '', application.area || '']
          );
        } else {
          await client.query(
            `INSERT INTO users (id, name, phone, password, role, area, status, session_version)
             VALUES ($1, $2, $3, $4, 'agent', $5, 'active', 0)`,
            [
              `user-agent-${Date.now()}`,
              application.fullName,
              application.phone,
              application.password || 'agent123',
              application.area || ''
            ]
          );
        }
      } else if (action === 'reject') {
        for (const u of allUsersRes.rows) {
          if (u.role !== 'admin' && isPhoneMatch(u.phone, application.phone)) {
            await client.query(`DELETE FROM users WHERE id = $1`, [u.id]);
          }
        }
      }

      return row;
    });

    res.json({
      success: true,
      message: `Agent application ${action === 'approve' ? 'Approved & Activated' : 'Rejected'} successfully`,
      data: mapApplicationRow(updatedAppRow)
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error processing application', error: err.message });
  }
});

// ==========================================
// 2B. MANAGE REGISTERED AGENTS (ADMIN ONLY)
// ==========================================

// GET /api/admin/agents
app.get('/api/admin/agents', async (req, res) => {
  try {
    // Auto-reactivate any expired suspensions in Neon Postgres first
    await pool.query(
      `UPDATE users
       SET status = 'active', suspended_until = NULL, suspension_reason = NULL, suspended_at = NULL
       WHERE role = 'agent' AND status = 'suspended' AND suspended_until IS NOT NULL AND suspended_until <= NOW()`
    );

    const [users, listingsRes] = await Promise.all([
      getAllUsers(),
      pool.query(`SELECT id, agent_id, agent_phone FROM listings`)
    ]);

    const listingOwners = listingsRes.rows;
    const agents = users
      .filter(u => u.role === 'agent' && u.status !== 'removed')
      .map(u => {
        const agentPhone = cleanPhone(u.phone);
        const roomCount = listingOwners.filter(l => {
          if (l.agent_id && l.agent_id === u.id) return true;
          if (l.agent_phone && cleanPhone(l.agent_phone) === agentPhone) return true;
          return false;
        }).length;

        const safeAgent = sanitizeUser(u);
        return {
          ...safeAgent,
          status: safeAgent.status || 'active',
          roomCount
        };
      });

    res.json({ success: true, count: agents.length, data: agents });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching agents', error: err.message });
  }
});

// PATCH /api/admin/agents/:id/suspend
app.patch('/api/admin/agents/:id/suspend', async (req, res) => {
  try {
    const { id } = req.params;
    const { durationHours, reason } = req.body || {};

    const hours = parseFloat(durationHours);
    if (isNaN(hours) || hours <= 0) {
      return res.status(400).json({ success: false, message: 'Valid duration in hours is required' });
    }

    const suspendedUntil = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    const suspensionReason = (reason || 'Misconduct or violation of housing guidelines').trim();

    const { rows } = await pool.query(
      `UPDATE users
       SET status = 'suspended',
           suspended_until = $2::timestamptz,
           suspension_reason = $3,
           suspended_at = NOW(),
           session_version = GREATEST(session_version, 1) + 1,
           session_token = NULL
       WHERE id = $1 AND role = 'agent'
       RETURNING id, name, phone, password, role, area, status,
                 suspended_until, suspension_reason, suspended_at, removed_at,
                 session_version, session_token, session_expires_at,
                 last_login_at, credentials_updated_at, previous_phones, created_at`,
      [id, suspendedUntil, suspensionReason]
    );

    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Agent not found' });
    }

    const safeAgent = sanitizeUser(mapUserRow(rows[0]));
    res.json({
      success: true,
      message: `Agent ${safeAgent.name} suspended until ${new Date(suspendedUntil).toLocaleString()}`,
      data: safeAgent
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error suspending agent', error: err.message });
  }
});

// PATCH /api/admin/agents/:id/unsuspend
app.patch('/api/admin/agents/:id/unsuspend', async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      `UPDATE users
       SET status = 'active',
           suspended_until = NULL,
           suspension_reason = NULL,
           suspended_at = NULL,
           session_version = GREATEST(session_version, 1) + 1,
           session_token = NULL
       WHERE id = $1 AND role = 'agent'
       RETURNING id, name, phone, password, role, area, status,
                 suspended_until, suspension_reason, suspended_at, removed_at,
                 session_version, session_token, session_expires_at,
                 last_login_at, credentials_updated_at, previous_phones, created_at`,
      [id]
    );

    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Agent not found' });
    }

    const safeAgent = sanitizeUser(mapUserRow(rows[0]));
    res.json({
      success: true,
      message: `Suspension lifted for agent ${safeAgent.name}. Account is now active.`,
      data: safeAgent
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error lifting suspension', error: err.message });
  }
});

// DELETE /api/admin/agents/:id
app.delete('/api/admin/agents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const agentToDelete = await findUserById(id);

    if (!agentToDelete) {
      return res.status(404).json({ success: false, message: 'Agent not found' });
    }

    if (agentToDelete.role === 'admin') {
      return res.status(403).json({ success: false, message: 'Main Admin account cannot be deleted' });
    }

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE users
         SET status = 'removed',
             removed_at = NOW(),
             session_version = GREATEST(session_version, 1) + 1,
             session_token = NULL
         WHERE id = $1`,
        [id]
      );

      const appsRes = await client.query(`SELECT id, phone FROM agent_applications`);
      for (const a of appsRes.rows) {
        if (isPhoneMatch(a.phone, agentToDelete.phone)) {
          await client.query(
            `UPDATE agent_applications SET status = 'rejected', reviewed_at = NOW() WHERE id = $1`,
            [a.id]
          );
        }
      }
    });

    res.json({
      success: true,
      message: `Agent ${agentToDelete.name} (${agentToDelete.phone}) has been removed. All active sessions revoked.`,
      data: { id: agentToDelete.id, name: agentToDelete.name, phone: agentToDelete.phone, status: 'removed' }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error deleting agent', error: err.message });
  }
});

// ==========================================
// 2C. GEOCODING & GPS SEARCH PROXY WITH IN-MEMORY CACHE
// ==========================================
const geocodeCache = new Map();
const GEOCODE_CACHE_TTL = 24 * 60 * 60 * 1000;

const cleanAddressObj = (raw) => {
  if (!raw) return '';
  const addr = raw.address || {};
  const road = addr.road || addr.pedestrian || addr.footway || addr.street || addr.neighbourhood || '';
  const suburb = addr.suburb || addr.residential || addr.city_district || '';
  const city = addr.city || addr.town || addr.village || addr.county || '';
  const cleanParts = [road, suburb, city].filter(Boolean);
  if (cleanParts.length > 0) {
    return cleanParts.join(', ');
  }
  return raw.display_name ? raw.display_name.split(',').slice(0, 3).join(', ') : '';
};

app.get('/api/geocode/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ success: false, message: 'Query parameter "q" is required' });
    }

    const cacheKey = `search:${q.toLowerCase()}`;
    const cached = geocodeCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < GEOCODE_CACHE_TTL)) {
      return res.json({ success: true, source: 'cache', data: cached.data });
    }

    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`;
    const response = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'UniStay-Student-Housing/1.0 (contact@unistay.internal)',
        'Accept-Language': 'en'
      }
    });

    if (!response.ok) {
      return res.status(response.status).json({ success: false, message: 'Upstream geocoding service error' });
    }

    const rawResults = await response.json();
    const formatted = (Array.isArray(rawResults) ? rawResults : []).map(item => ({
      lat: parseFloat(parseFloat(item.lat).toFixed(5)),
      lng: parseFloat(parseFloat(item.lon).toFixed(5)),
      displayName: item.display_name,
      formattedAddress: cleanAddressObj(item),
      type: item.type,
      importance: item.importance
    }));

    if (geocodeCache.size > 500) {
      const firstKey = geocodeCache.keys().next().value;
      geocodeCache.delete(firstKey);
    }
    geocodeCache.set(cacheKey, { data: formatted, timestamp: Date.now() });

    res.json({ success: true, source: 'live', data: formatted });
  } catch (err) {
    console.error('Geocode search error:', err);
    res.status(500).json({ success: false, message: 'Geocoding search failed', error: err.message });
  }
});

app.get('/api/geocode/reverse', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ success: false, message: 'Valid lat and lng query parameters are required' });
    }

    const rLat = parseFloat(lat.toFixed(4));
    const rLng = parseFloat(lng.toFixed(4));
    const cacheKey = `rev:${rLat},${rLng}`;

    const cached = geocodeCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < GEOCODE_CACHE_TTL)) {
      return res.json({ success: true, source: 'cache', data: cached.data });
    }

    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${rLat}&lon=${rLng}`;
    const response = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'UniStay-Student-Housing/1.0 (contact@unistay.internal)',
        'Accept-Language': 'en'
      }
    });

    if (!response.ok) {
      return res.status(response.status).json({ success: false, message: 'Upstream reverse geocoding error' });
    }

    const raw = await response.json();
    const cleanAddr = cleanAddressObj(raw) || raw.display_name || `${rLat}, ${rLng}`;
    const resultData = {
      lat: rLat,
      lng: rLng,
      formattedAddress: cleanAddr,
      displayName: raw.display_name || cleanAddr,
      addressDetails: raw.address || {}
    };

    if (geocodeCache.size > 500) {
      const firstKey = geocodeCache.keys().next().value;
      geocodeCache.delete(firstKey);
    }
    geocodeCache.set(cacheKey, { data: resultData, timestamp: Date.now() });

    res.json({ success: true, source: 'live', data: resultData });
  } catch (err) {
    console.error('Reverse geocode error:', err);
    res.status(500).json({ success: false, message: 'Reverse geocoding failed', error: err.message });
  }
});

// ==========================================
// 3. ROOM LISTINGS & STATUS MANAGEMENT (Neon Postgres + listing_media)
// ==========================================

// GET all listings
app.get('/api/listings', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  try {
    const [listings, authUser] = await Promise.all([
      getAllListings(),
      resolveOptionalAuthUser(req)
    ]);

    const canViewAllRooms = Boolean(authUser && (isAdminRole(authUser.role) || authUser.role === 'agent'));

    if (!canViewAllRooms) {
      const visibleListings = listings
        .filter(isRoomAvailable)
        .map(sanitizePublicListing);
      return res.json({ success: true, count: visibleListings.length, data: visibleListings });
    }

    const [pendingDelRes, usersList] = await Promise.all([
      pool.query(`SELECT listing_id FROM delete_requests WHERE status = 'pending'`),
      getAllUsers()
    ]);

    const pendingListingIds = new Set(pendingDelRes.rows.map(r => r.listing_id));
    const visibleListings = listings.map(l => ({
      ...enrichListingUploader(l, usersList),
      hasPendingDeleteRequest: pendingListingIds.has(l.id)
    }));

    res.json({ success: true, count: visibleListings.length, data: visibleListings });
  } catch (err) {
    console.error('Error fetching listings:', err);
    res.status(500).json({ success: false, message: 'Error fetching listings', error: err.message });
  }
});

// GET single listing by ID
app.get('/api/listings/:id', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  try {
    const [room, authUser] = await Promise.all([
      getListingById(req.params.id),
      resolveOptionalAuthUser(req)
    ]);

    const canViewAllRooms = Boolean(authUser && (isAdminRole(authUser.role) || authUser.role === 'agent'));

    if (!room) {
      return res.status(404).json({ success: false, message: 'Room listing not found' });
    }

    if (!canViewAllRooms && !isRoomAvailable(room)) {
      return res.status(403).json({
        success: false,
        code: 'ROOM_UNAVAILABLE',
        message: 'This room is currently booked and not publicly accessible.'
      });
    }

    if (!canViewAllRooms) {
      return res.json({ success: true, data: sanitizePublicListing(room) });
    }

    const [usersList, pendingDelRes] = await Promise.all([
      getAllUsers(),
      pool.query(
        `SELECT 1 FROM delete_requests WHERE status = 'pending' AND listing_id = $1 LIMIT 1`,
        [room.id]
      )
    ]);

    const hasPendingDeleteRequest = pendingDelRes.rows.length > 0;
    res.json({ success: true, data: { ...enrichListingUploader(room, usersList), hasPendingDeleteRequest } });
  } catch (err) {
    console.error('Error fetching listing:', err);
    res.status(500).json({ success: false, message: 'Error fetching listing', error: err.message });
  }
});

// PATCH /api/listings/:id/status
app.patch('/api/listings/:id/status', requireAuth, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!['available', 'occupied', 'reserved'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Allowed values: available, occupied, reserved'
      });
    }

    const existing = await getListingById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Room listing not found' });
    }

    if (!isAdminRole(req.user.role) && existing.agentId !== req.user.id && !isPhoneMatch(existing.agentPhone, req.user.phone)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'You can only update status for your own room listings.'
      });
    }

    await pool.query(
      `UPDATE listings
       SET status = $2,
           is_booked = ($2 <> 'available'),
           status_updated_at = NOW(),
           updated_at = NOW()
       WHERE id = $1`,
      [id, status]
    );

    const [updated, usersList, pendingDelRes] = await Promise.all([
      getListingById(id),
      getAllUsers(),
      pool.query(
        `SELECT 1 FROM delete_requests WHERE status = 'pending' AND listing_id = $1 LIMIT 1`,
        [id]
      )
    ]);

    res.json({
      success: true,
      message: `Room status updated to ${status}`,
      data: {
        ...enrichListingUploader(updated, usersList),
        hasPendingDeleteRequest: pendingDelRes.rows.length > 0
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error updating room status', error: err.message });
  }
});

// Shared handler for PUT & PATCH /api/listings/:id — updates listing details & GPS pin in Neon Postgres
const handleUpdateListing = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  try {
    const { id } = req.params;
    const current = await getListingById(id);

    if (!current) {
      return res.status(404).json({ success: false, message: 'Room listing not found' });
    }

    if (!isAdminRole(req.user.role) && current.agentId !== req.user.id && !isPhoneMatch(current.agentPhone, req.user.phone)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'You can only edit details for your own room listings.'
      });
    }

    const {
      title,
      description,
      rentAmount,
      electricityPerUnit,
      priceGroup,
      status,
      landlordAtPG,
      landlordName,
      landlordPhone,
      electricityBackup,
      acRoom,
      waterGeyser,
      latitude,
      longitude,
      address,
      customCategories
    } = req.body || {};

    let nextTitle = current.title;
    let nextDescription = current.description;
    let nextRent = current.rentAmount;
    let nextPriceGroup = current.priceGroup;
    let nextElec = current.electricityPerUnit;
    let nextStatus = current.status;
    let statusChanged = false;
    let nextLandlordAtPG = current.landlordAtPG;
    let nextLandlordName = current.landlordName;
    let nextLandlordPhone = current.landlordPhone;
    let nextElecBackup = current.electricityBackup;
    let nextAcRoom = current.acRoom;
    let nextWaterGeyser = current.waterGeyser;
    let nextLat = current.latitude;
    let nextLng = current.longitude;
    let nextAddress = current.address;
    let nextCategories = current.customCategories || [];

    if (title !== undefined) {
      const trimmedTitle = String(title).trim();
      if (!trimmedTitle) {
        return res.status(400).json({ success: false, message: 'Room title cannot be empty.' });
      }
      nextTitle = trimmedTitle;
    }
    if (description !== undefined) nextDescription = String(description).trim();
    if (rentAmount !== undefined) {
      const parsedRent = Number(rentAmount);
      if (!Number.isFinite(parsedRent) || parsedRent <= 0) {
        return res.status(400).json({ success: false, message: 'Monthly rent must be a valid positive number.' });
      }
      nextRent = parsedRent;
      if (!priceGroup || priceGroup === 'budget' || priceGroup === 'auto') {
        nextPriceGroup = parsedRent <= 8000 ? 'standard' : 'premium';
      }
    }
    if (priceGroup && ['standard', 'premium'].includes(priceGroup)) {
      nextPriceGroup = priceGroup;
    } else if (priceGroup === 'budget') {
      nextPriceGroup = 'standard';
    }
    if (electricityPerUnit !== undefined) {
      const parsedElec = parseFloat(electricityPerUnit);
      if (!Number.isFinite(parsedElec) || parsedElec < 0) {
        return res.status(400).json({ success: false, message: 'Electricity rate must be 0 or greater.' });
      }
      nextElec = parsedElec;
    }
    if (status !== undefined) {
      if (!['available', 'occupied', 'reserved'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status. Allowed values: available, occupied, reserved.' });
      }
      if (status !== current.status) {
        nextStatus = status;
        statusChanged = true;
      }
    }
    if (landlordAtPG !== undefined) nextLandlordAtPG = landlordAtPG === true || landlordAtPG === 'true';
    if (landlordName !== undefined) nextLandlordName = String(landlordName).trim();
    if (landlordPhone !== undefined) nextLandlordPhone = String(landlordPhone).trim();
    if (electricityBackup !== undefined) nextElecBackup = electricityBackup === true || electricityBackup === 'true';
    if (acRoom !== undefined) nextAcRoom = acRoom === true || acRoom === 'true';
    if (waterGeyser !== undefined) nextWaterGeyser = waterGeyser === true || waterGeyser === 'true';
    if (latitude !== undefined) {
      const parsedLat = parseFloat(latitude);
      if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
        return res.status(400).json({ success: false, message: 'Latitude must be a valid coordinate between -90 and 90.' });
      }
      nextLat = parseFloat(parsedLat.toFixed(6));
    }
    if (longitude !== undefined) {
      const parsedLng = parseFloat(longitude);
      if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
        return res.status(400).json({ success: false, message: 'Longitude must be a valid coordinate between -180 and 180.' });
      }
      nextLng = parseFloat(parsedLng.toFixed(6));
    }
    if (address !== undefined) nextAddress = String(address).trim();
    if (Array.isArray(customCategories)) {
      nextCategories = customCategories.map((c) => String(c).trim()).filter(Boolean);
    } else if (typeof customCategories === 'string') {
      nextCategories = customCategories.split(',').map((c) => c.trim()).filter(Boolean);
    }

    await pool.query(
      `UPDATE listings
       SET title = $2,
           description = $3,
           rent_amount = $4,
           electricity_per_unit = $5,
           price_group = $6,
           status = $7,
           is_booked = ($7 <> 'available'),
           landlord_at_pg = $8,
           landlord_name = $9,
           landlord_phone = $10,
           electricity_backup = $11,
           ac_room = $12,
           water_geyser = $13,
           latitude = $14,
           longitude = $15,
           address = $16,
           custom_categories = $17::jsonb,
           status_updated_at = CASE WHEN $18 THEN NOW() ELSE status_updated_at END,
           updated_at = NOW()
       WHERE id = $1`,
      [
        id,
        nextTitle,
        nextDescription,
        nextRent,
        nextElec,
        nextPriceGroup,
        nextStatus,
        nextLandlordAtPG,
        nextLandlordName,
        nextLandlordPhone,
        nextElecBackup,
        nextAcRoom,
        nextWaterGeyser,
        nextLat,
        nextLng,
        nextAddress,
        JSON.stringify(nextCategories),
        statusChanged
      ]
    );

    const [updated, usersList, pendingDelRes] = await Promise.all([
      getListingById(id),
      getAllUsers(),
      pool.query(
        `SELECT 1 FROM delete_requests WHERE status = 'pending' AND listing_id = $1 LIMIT 1`,
        [id]
      )
    ]);

    res.json({
      success: true,
      message: 'Room details updated and synced to database successfully',
      data: {
        ...enrichListingUploader(updated, usersList),
        hasPendingDeleteRequest: pendingDelRes.rows.length > 0
      }
    });
  } catch (err) {
    console.error('Error updating listing details:', err);
    res.status(500).json({ success: false, message: 'Error updating room details', error: err.message });
  }
};

// PUT & PATCH /api/listings/:id
app.put('/api/listings/:id', requireAuth, handleUpdateListing);
app.patch('/api/listings/:id', requireAuth, handleUpdateListing);

// POST /api/cloudinary/sign-upload — Generate short-lived signed payload(s) for direct browser-to-Cloudinary uploads
// Returns BOTH video and image signatures in one request to eliminate redundant Render + Neon auth round-trips
app.post('/api/cloudinary/sign-upload', requireAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (!isCloudinaryConfigured) {
    return res.status(503).json({
      success: false,
      code: 'CLOUDINARY_NOT_CONFIGURED',
      message: 'Cloudinary media storage is not configured on this server.'
    });
  }

  try {
    const rawType = String(req.body?.resourceType || 'video').toLowerCase();
    const resourceType = rawType === 'image' ? 'image' : 'video';
    const timestamp = Math.floor(Date.now() / 1000);

    const buildSignedEntry = (type) => {
      const folder = type === 'image' ? 'unistay_rooms/images' : 'unistay_rooms/videos';
      const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, CLOUDINARY_API_SECRET);
      return {
        cloudName: CLOUDINARY_CLOUD_NAME,
        apiKey: CLOUDINARY_API_KEY,
        timestamp,
        folder,
        resourceType: type,
        signature,
        uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${type}/upload`
      };
    };

    const videoSig = buildSignedEntry('video');
    const imageSig = buildSignedEntry('image');
    const primarySig = resourceType === 'image' ? imageSig : videoSig;

    res.json({
      success: true,
      data: {
        ...primarySig,
        signatures: {
          video: videoSig,
          image: imageSig
        }
      }
    });
  } catch (err) {
    console.error('[Cloudinary] Failed to sign upload request:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to prepare Cloudinary upload signature.'
    });
  }
});

// POST new listing with 3-part video/image uploads (sleeping, kitchen, washing) -> Cloudinary URLs & public_ids saved in listing_media
app.post(
  '/api/listings',
  requireAuth,
  (req, res, next) => {
    // JSON fast-path: skip Multer completely when media was already uploaded directly to Cloudinary
    if (!req.is('multipart/form-data')) {
      return next();
    }
    upload.fields([
      { name: 'video_sleeping', maxCount: 1 },
      { name: 'video_kitchen', maxCount: 1 },
      { name: 'video_washing', maxCount: 1 },
      { name: 'video', maxCount: 1 }, // legacy fallback for sleeping
      { name: 'image_sleeping', maxCount: 1 },
      { name: 'image_kitchen', maxCount: 1 },
      { name: 'image_washing', maxCount: 1 },
      { name: 'image', maxCount: 1 } // cover image
    ])(req, res, (err) => {
      if (err) {
        console.error('[Multer] Listing upload error:', err.message);
        const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        return res.status(status).json({
          success: false,
          message: err.code === 'LIMIT_FILE_SIZE'
            ? 'Video or image file exceeds the 500MB per-file upload size limit.'
            : `Upload error: ${err.message}`
        });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const {
        title,
        description,
        rentAmount,
        electricityPerUnit,
        priceGroup,
        status = 'available',
        landlordAtPG,
        landlordName,
        landlordPhone,
        electricityBackup,
        acRoom,
        waterGeyser,
        latitude,
        longitude,
        address,
        customCategories,
        videoUrl_sleeping,
        videoPublicId_sleeping,
        videoUrl_kitchen,
        videoPublicId_kitchen,
        videoUrl_washing,
        videoPublicId_washing,
        videoUrl: fallbackVideoUrl,
        imageUrl_sleeping,
        imagePublicId_sleeping,
        imageUrl_kitchen,
        imagePublicId_kitchen,
        imageUrl_washing,
        imagePublicId_washing,
        imageUrl: fallbackImageUrl,
        imagePublicId: fallbackImagePublicId,
        agentId,
        agentName
      } = req.body || {};

      if (!title || !rentAmount) {
        return res.status(400).json({ success: false, message: 'Title and Rent amount are required' });
      }

      // Check presence of all 3 mandatory video tree sections
      const sleepingFile = req.files?.['video_sleeping']?.[0] || req.files?.['video']?.[0];
      const sleepingUrlFallback = videoUrl_sleeping || fallbackVideoUrl;
      const hasSleeping = Boolean(sleepingFile || (sleepingUrlFallback && sleepingUrlFallback.trim()));

      const kitchenFile = req.files?.['video_kitchen']?.[0];
      const kitchenUrlFallback = videoUrl_kitchen;
      const hasKitchen = Boolean(kitchenFile || (kitchenUrlFallback && kitchenUrlFallback.trim()));

      const washingFile = req.files?.['video_washing']?.[0];
      const washingUrlFallback = videoUrl_washing;
      const hasWashing = Boolean(washingFile || (washingUrlFallback && washingUrlFallback.trim()));

      if (!hasSleeping || !hasKitchen || !hasWashing) {
        const missing = [];
        if (!hasSleeping) missing.push('Sleeping Room (Root Node)');
        if (!hasKitchen) missing.push('Kitchen (Left Subtree)');
        if (!hasWashing) missing.push('Washing Room (Right Subtree)');

        return res.status(400).json({
          success: false,
          message: `All 3 video tour sections are mandatory: 1) Sleeping Room, 2) Kitchen, and 3) Washing Room. Missing: ${missing.join(', ')}. If you only have one video, please trim/cut it into 3 clips before uploading.`
        });
      }

      const normalizedAddress = (address || 'Near Student University Hub').trim();
      const rentNum = parseFloat(rentAmount);
      const normalizedSleepingUrl = sleepingUrlFallback ? optimizeVideoUrl(sleepingUrlFallback.trim()) : '';

      // Only stop listing if an identical room or already-uploaded sleeping video is already listed in Neon Postgres
      const existingDuplicate = await findDuplicateListing({
        title: title.trim(),
        rentAmount: rentNum,
        address: normalizedAddress,
        sleepingVideoUrl: normalizedSleepingUrl
      });
      if (existingDuplicate) {
        if (req.files && typeof req.files === 'object') {
          Object.values(req.files).flat().forEach((f) => {
            if (f?.path && fs.existsSync(f.path)) {
              try {
                fs.unlinkSync(f.path);
              } catch {
                // ignore cleanup errors
              }
            }
          });
        }
        return res.status(409).json({
          success: false,
          code: 'ALREADY_LISTED',
          existingListingId: existingDuplicate.id,
          message:
            existingDuplicate.matchType === 'video'
              ? `This video is already uploaded and listed under "${existingDuplicate.title}".`
              : `Room "${existingDuplicate.title}" with the same rent and address is already listed.`
        });
      }

      // Upload video sections to Cloudinary (or accept direct browser-uploaded Cloudinary URL + publicId)
      const uploadVideoSection = async (file, fallbackUrl, explicitPublicId, label) => {
        if (file) {
          if (isCloudinaryConfigured) {
            const uploaded = await uploadFileToCloudinary(file.path, 'video', 'unistay_rooms/videos');
            if (uploaded?.url) {
              console.log(`[Cloudinary] ${label} video stored at: ${uploaded.url} (public_id: ${uploaded.publicId})`);
              return {
                url: optimizeVideoUrl(uploaded.url),
                publicId: uploaded.publicId
              };
            }
          }
          return {
            url: `/uploads/videos/${file.filename}`,
            publicId: null
          };
        }
        const trimmed = (fallbackUrl || '').trim();
        const parsed = parseCloudinaryUrl(trimmed);
        return {
          url: optimizeVideoUrl(trimmed),
          publicId: (explicitPublicId || '').trim() || parsed?.publicId || null
        };
      };

      // Upload optional image sections (cover, sleeping, kitchen, washing) or accept direct Cloudinary URL + publicId
      const uploadImageSection = async (file, fallbackUrl, explicitPublicId, label) => {
        if (file) {
          if (isCloudinaryConfigured) {
            const uploaded = await uploadFileToCloudinary(file.path, 'image', 'unistay_rooms/images');
            if (uploaded?.url) {
              console.log(`[Cloudinary] ${label} photo stored at: ${uploaded.url} (public_id: ${uploaded.publicId})`);
              return {
                url: uploaded.url,
                publicId: uploaded.publicId
              };
            }
          }
          return {
            url: `/uploads/images/${file.filename}`,
            publicId: null
          };
        }
        const trimmed = (fallbackUrl || '').trim();
        if (!trimmed) return null;
        const parsed = parseCloudinaryUrl(trimmed);
        return {
          url: trimmed,
          publicId: (explicitPublicId || '').trim() || parsed?.publicId || null
        };
      };

      // Upload the 3 video sections and optional images in parallel (no-op instant return for direct-uploaded Cloudinary URLs)
      const [
        sleepingVideo,
        kitchenVideo,
        washingVideo,
        coverImage,
        sleepingImage,
        kitchenImage,
        washingImage
      ] = await Promise.all([
        uploadVideoSection(sleepingFile, sleepingUrlFallback, videoPublicId_sleeping, 'Sleeping Room'),
        uploadVideoSection(kitchenFile, kitchenUrlFallback, videoPublicId_kitchen, 'Kitchen'),
        uploadVideoSection(washingFile, washingUrlFallback, videoPublicId_washing, 'Washing Room'),
        uploadImageSection(req.files?.['image']?.[0], fallbackImageUrl, fallbackImagePublicId, 'Cover'),
        uploadImageSection(req.files?.['image_sleeping']?.[0], imageUrl_sleeping, imagePublicId_sleeping, 'Sleeping Room'),
        uploadImageSection(req.files?.['image_kitchen']?.[0], imageUrl_kitchen, imagePublicId_kitchen, 'Kitchen'),
        uploadImageSection(req.files?.['image_washing']?.[0], imageUrl_washing, imagePublicId_washing, 'Washing Room')
      ]);

      const mediaEntries = [
        { mediaKind: 'video', section: 'sleeping', url: sleepingVideo.url, publicId: sleepingVideo.publicId },
        { mediaKind: 'video', section: 'kitchen', url: kitchenVideo.url, publicId: kitchenVideo.publicId },
        { mediaKind: 'video', section: 'washing', url: washingVideo.url, publicId: washingVideo.publicId }
      ];

      if (sleepingImage?.url) {
        mediaEntries.push({ mediaKind: 'image', section: 'sleeping', url: sleepingImage.url, publicId: sleepingImage.publicId });
      }
      if (kitchenImage?.url) {
        mediaEntries.push({ mediaKind: 'image', section: 'kitchen', url: kitchenImage.url, publicId: kitchenImage.publicId });
      }
      if (washingImage?.url) {
        mediaEntries.push({ mediaKind: 'image', section: 'washing', url: washingImage.url, publicId: washingImage.publicId });
      }
      if (coverImage?.url) {
        mediaEntries.push({ mediaKind: 'image', section: 'cover', url: coverImage.url, publicId: coverImage.publicId });
      } else if (!sleepingImage?.url && !kitchenImage?.url && !washingImage?.url) {
        mediaEntries.push({
          mediaKind: 'image',
          section: 'cover',
          url: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80',
          publicId: null
        });
      }

      let parsedCategories = [];
      if (Array.isArray(customCategories)) {
        parsedCategories = customCategories;
      } else if (typeof customCategories === 'string') {
        parsedCategories = customCategories
          .split(',')
          .map(c => c.trim())
          .filter(Boolean);
      }

      let calculatedPriceGroup = priceGroup;
      if (!calculatedPriceGroup || calculatedPriceGroup === 'auto' || calculatedPriceGroup === 'budget') {
        calculatedPriceGroup = rentNum <= 8000 ? 'standard' : 'premium';
      }

      const finalStatus = ['available', 'occupied', 'reserved'].includes(status) ? status : 'available';
      const finalAgentId = req.user.role === 'admin' ? (agentId || req.user.id) : req.user.id;
      const finalAgentName = req.user.role === 'admin' ? (agentName || req.user.name) : req.user.name;
      const finalAgentPhone = req.user.phone || '';
      const listingId = `house-${Date.now()}`;

      // Verify agent_id FK exists if admin passed a custom agentId; otherwise fall back to req.user.id
      let verifiedAgentId = req.user.id;
      let resolvedUploaderRole = isAdminRole(req.user.role) ? 'admin' : 'agent';
      if (finalAgentId && finalAgentId !== req.user.id) {
        const targetAgent = await findUserById(finalAgentId);
        if (targetAgent) {
          verifiedAgentId = targetAgent.id;
          resolvedUploaderRole = isAdminRole(targetAgent.role) ? 'admin' : 'agent';
        }
      }

      // Single atomic batched transaction: 1 INSERT listings + 1 UNNEST INSERT listing_media (zero post-insert SELECTs)
      const createdListing = await createListingWithMedia(
        [
          listingId,
          title.trim(),
          (description || '').trim(),
          rentNum,
          parseFloat(electricityPerUnit) || 8.0,
          calculatedPriceGroup,
          finalStatus,
          landlordAtPG === 'true' || landlordAtPG === true,
          (landlordName || '').trim(),
          (landlordPhone || '').trim(),
          electricityBackup === 'true' || electricityBackup === true,
          acRoom === 'true' || acRoom === true,
          waterGeyser === 'true' || waterGeyser === true,
          parseFloat(latitude) || 28.5355,
          parseFloat(longitude) || 77.2090,
          (address || 'Near Student University Hub').trim(),
          JSON.stringify(parsedCategories),
          verifiedAgentId,
          finalAgentName,
          finalAgentPhone
        ],
        mediaEntries
      );

      res.status(201).json({
        success: true,
        message: 'Room listing added successfully',
        data: {
          ...createdListing,
          uploaderRole: resolvedUploaderRole,
          hasPendingDeleteRequest: false
        }
      });
    } catch (err) {
      // Clean up any staged Multer temp files if upload/DB save failed
      if (req.files && typeof req.files === 'object') {
        Object.values(req.files).flat().forEach((f) => {
          if (f?.path && fs.existsSync(f.path)) {
            try {
              fs.unlinkSync(f.path);
            } catch {
              // ignore cleanup errors
            }
          }
        });
      }
      console.error('Error creating listing:', err);
      res.status(500).json({ success: false, message: 'Server error adding listing', error: err.message });
    }
  }
);

// DELETE a listing (Main Admin / Super Admin or Owning Agent) — strict atomic-style cascade across Cloudinary + Neon Postgres
app.delete('/api/listings/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const [existing, mediaRows] = await Promise.all([
      getListingById(id),
      getListingMediaRows(id)
    ]);

    if (!existing) {
      return res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Listing not found' });
    }

    const isOwner = existing.agentId === req.user.id || (existing.agentPhone && isPhoneMatch(existing.agentPhone, req.user.phone));
    if (!isAdminRole(req.user.role) && !isOwner) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Only Main Admin or the owning Agent can delete this listing.'
      });
    }

    // Step 1: Strictly purge all Cloudinary media assets (listing_media + videoUrl/videoTree/images fallback).
    // Aborts on non-404 Cloudinary auth/5xx/network errors so Postgres rows are NOT deleted while cloud media remains orphaned.
    const purgeSummary = await purgeListingMediaStrict(mediaRows, existing);

    // Step 2: Only after media deletion succeeds (or returns not found / 404), run atomic Postgres transaction
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM listing_media WHERE listing_id = $1`, [id]);
      await client.query(`DELETE FROM listings WHERE id = $1`, [id]);
      await client.query(
        `UPDATE delete_requests
         SET status = 'approved', reviewed_at = NOW()
         WHERE listing_id = $1 AND status = 'pending'`,
        [id]
      );
    });

    res.status(200).json({
      success: true,
      listingId: id,
      purgedMedia: purgeSummary,
      message: 'Listing, 3-part video walkthrough, and photos permanently deleted from Cloudinary and Neon Postgres.'
    });
  } catch (err) {
    if (err instanceof MediaPurgeError) {
      return res.status(err.statusCode || 502).json({
        success: false,
        code: 'CLOUDINARY_PURGE_FAILED',
        message: 'Failed to delete media from Cloudinary; listing was preserved in Neon Postgres to avoid orphaned files.',
        error: err.message,
        failedAssets: err.failedAssets
      });
    }
    console.error('Error deleting listing:', err);
    res.status(500).json({ success: false, message: 'Error deleting listing', error: err.message });
  }
});

// ==========================================
// 4. LISTING DELETION REQUESTS (AGENT -> ADMIN)
// ==========================================

// POST /api/listings/:id/delete-request
app.post('/api/listings/:id/delete-request', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Reason for deletion is required.' });
    }

    const listing = await getListingById(id);
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    const existingPending = await pool.query(
      `SELECT id FROM delete_requests WHERE listing_id = $1 AND status = 'pending' LIMIT 1`,
      [id]
    );
    if (existingPending.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'A deletion request for this listing is already pending Main Admin approval.'
      });
    }

    const delReqId = `del-req-${Date.now()}`;
    const { rows } = await pool.query(
      `INSERT INTO delete_requests (
         id, listing_id, listing_title, listing_rent, listing_address, listing_image,
         agent_id, agent_name, agent_phone, reason, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
       RETURNING id, listing_id, listing_title, listing_rent, listing_address, listing_image,
                 agent_id, agent_name, agent_phone, reason, status, reviewed_at, created_at`,
      [
        delReqId,
        id,
        listing.title,
        listing.rentAmount,
        listing.address,
        listing.images && listing.images[0] ? listing.images[0] : '',
        req.user.id,
        req.user.name,
        req.user.phone || '',
        reason.trim()
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Deletion request submitted for Main Admin approval.',
      data: mapDeleteRequestRow(rows[0])
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error creating deletion request', error: err.message });
  }
});

// GET /api/delete-requests
app.get('/api/delete-requests', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, listing_id, listing_title, listing_rent, listing_address, listing_image,
              agent_id, agent_name, agent_phone, reason, status, reviewed_at, created_at
       FROM delete_requests
       ORDER BY created_at DESC`
    );
    const deleteRequests = rows.map(mapDeleteRequestRow);
    res.json({ success: true, count: deleteRequests.length, data: deleteRequests });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching deletion requests', error: err.message });
  }
});

// PATCH /api/delete-requests/:id
app.patch('/api/delete-requests/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body || {}; // 'approve' | 'reject'

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be "approve" or "reject"' });
    }

    const existingRes = await pool.query(
      `SELECT id, listing_id, listing_title, listing_rent, listing_address, listing_image,
              agent_id, agent_name, agent_phone, reason, status, reviewed_at, created_at
       FROM delete_requests
       WHERE id = $1
       LIMIT 1`,
      [id]
    );

    if (!existingRes.rows[0]) {
      return res.status(404).json({ success: false, message: 'Deletion request not found' });
    }

    const deleteReq = mapDeleteRequestRow(existingRes.rows[0]);
    const nextStatus = action === 'approve' ? 'approved' : 'rejected';

    let purgeSummary = null;
    if (action === 'approve') {
      const [listingToDelete, mediaRows] = await Promise.all([
        getListingById(deleteReq.listingId),
        getListingMediaRows(deleteReq.listingId)
      ]);
      if (listingToDelete || mediaRows.length > 0) {
        purgeSummary = await purgeListingMediaStrict(mediaRows, listingToDelete);
      }
    }

    const updatedReqRow = await withTransaction(async (client) => {
      if (action === 'approve') {
        await client.query(`DELETE FROM listing_media WHERE listing_id = $1`, [deleteReq.listingId]);
        await client.query(`DELETE FROM listings WHERE id = $1`, [deleteReq.listingId]);
        await client.query(
          `UPDATE delete_requests
           SET status = 'approved', reviewed_at = NOW()
           WHERE listing_id = $1 AND status = 'pending' AND id <> $2`,
          [deleteReq.listingId, id]
        );
      }

      const updateRes = await client.query(
        `UPDATE delete_requests
         SET status = $2, reviewed_at = NOW()
         WHERE id = $1
         RETURNING id, listing_id, listing_title, listing_rent, listing_address, listing_image,
                   agent_id, agent_name, agent_phone, reason, status, reviewed_at, created_at`,
        [id, nextStatus]
      );

      return updateRes.rows[0];
    });

    res.json({
      success: true,
      purgedMedia: purgeSummary,
      message: `Listing deletion request ${action === 'approve' ? 'Approved (Listing & cloud media permanently removed)' : 'Rejected'} successfully.`,
      data: mapDeleteRequestRow(updatedReqRow)
    });
  } catch (err) {
    if (err instanceof MediaPurgeError) {
      return res.status(err.statusCode || 502).json({
        success: false,
        code: 'CLOUDINARY_PURGE_FAILED',
        message: 'Failed to delete media from Cloudinary; listing and deletion request were preserved to avoid orphaned files.',
        error: err.message,
        failedAssets: err.failedAssets
      });
    }
    res.status(500).json({ success: false, message: 'Error processing deletion request', error: err.message });
  }
});

// ==========================================
// 4B. DISPUTES, CHECKUP REQUESTS & SUPPORT TICKETS (NEON POSTGRES)
// ==========================================

const VALID_SUPPORT_CATEGORIES = new Set(['dispute', 'parent', 'frro', 'general']);
const VALID_SUPPORT_STATUSES = new Set(['open', 'in_progress', 'resolved', 'dismissed']);

// POST /api/support-tickets — Public endpoint to save a student/parent dispute, checkup, or support request in Neon Postgres
app.post('/api/support-tickets', async (req, res) => {
  try {
    const {
      category = 'general',
      senderName,
      contactPhone,
      pgRoomName = '',
      landlordName = '',
      details = ''
    } = req.body || {};

    const cleanName = String(senderName || '').trim();
    const cleanContact = String(contactPhone || '').trim();
    const phoneDigits = cleanPhone(cleanContact);

    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: 'Your full name is required.'
      });
    }

    if (!cleanContact || phoneDigits.length < 7) {
      return res.status(400).json({
        success: false,
        message: 'A valid contact number is required so our support team can reach you.'
      });
    }

    const safeCategory = VALID_SUPPORT_CATEGORIES.has(String(category).toLowerCase())
      ? String(category).toLowerCase()
      : 'general';
    const cleanPgRoom = String(pgRoomName || '').trim().slice(0, 200);
    let resolvedLandlordName = String(landlordName || '').trim().slice(0, 160);
    let resolvedLandlordPhone = '';
    let resolvedListingId = null;

    // Auto-enrich landlord & listing link from Neon Postgres if PG / Room name matches an existing listing
    if (cleanPgRoom) {
      try {
        const matchRes = await pool.query(
          `SELECT id, landlord_name, landlord_phone
           FROM listings
           WHERE LOWER(title) = LOWER($1)
              OR LOWER(title) LIKE LOWER($2)
              OR LOWER(address) LIKE LOWER($2)
           ORDER BY (LOWER(title) = LOWER($1)) DESC, created_at DESC
           LIMIT 1`,
          [cleanPgRoom, `%${cleanPgRoom}%`]
        );
        if (matchRes.rows[0]) {
          resolvedListingId = matchRes.rows[0].id;
          if (!resolvedLandlordName && matchRes.rows[0].landlord_name) {
            resolvedLandlordName = matchRes.rows[0].landlord_name;
          }
          if (matchRes.rows[0].landlord_phone) {
            resolvedLandlordPhone = matchRes.rows[0].landlord_phone;
          }
        }
      } catch (matchErr) {
        console.warn('[Support] Optional listing auto-match skipped:', matchErr.message);
      }
    }

    const ticketId = `SUP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const insertRes = await pool.query(
      `INSERT INTO support_tickets (
         id, category, sender_name, contact_phone, pg_room_name,
         landlord_name, landlord_phone, listing_id, details, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'open')
       RETURNING id, category, sender_name, contact_phone, pg_room_name,
                 landlord_name, landlord_phone, listing_id, details,
                 status, admin_notes, resolved_at, created_at, updated_at`,
      [
        ticketId,
        safeCategory,
        cleanName.slice(0, 160),
        cleanContact.slice(0, 40),
        cleanPgRoom,
        resolvedLandlordName,
        resolvedLandlordPhone,
        resolvedListingId,
        String(details || '').trim().slice(0, 2000)
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Your request has been logged with the Off-Campus Support Desk.',
      data: mapSupportTicketRow(insertRes.rows[0])
    });
  } catch (err) {
    console.error('[Support] Error creating support ticket:', err);
    res.status(500).json({
      success: false,
      message: 'Could not save support request to database. Please try again.'
    });
  }
});

// GET /api/admin/support-tickets — Admin overview of all disputes, parent checkups, FRRO & support requests + repeat-dispute landlord analytics
app.get('/api/admin/support-tickets', requireAdmin, async (req, res) => {
  try {
    const [ticketsRes, landlordsRes] = await Promise.all([
      pool.query(
        `SELECT id, category, sender_name, contact_phone, pg_room_name,
                landlord_name, landlord_phone, listing_id, details,
                status, admin_notes, resolved_at, created_at, updated_at
         FROM support_tickets
         ORDER BY
           CASE status
             WHEN 'open' THEN 0
             WHEN 'in_progress' THEN 1
             WHEN 'resolved' THEN 2
             ELSE 3
           END ASC,
           created_at DESC`
      ),
      pool.query(
        `SELECT
           MAX(COALESCE(NULLIF(TRIM(landlord_name), ''), NULLIF(TRIM(pg_room_name), ''), 'Unspecified Landlord / PG')) AS label,
           MAX(NULLIF(TRIM(landlord_name), '')) AS landlord_name,
           MAX(NULLIF(TRIM(landlord_phone), '')) AS landlord_phone,
           MAX(NULLIF(TRIM(pg_room_name), '')) AS pg_room_name,
           COUNT(*)::int AS total_tickets,
           COUNT(*) FILTER (WHERE category = 'dispute')::int AS dispute_count,
           COUNT(*) FILTER (WHERE status IN ('open', 'in_progress'))::int AS active_count,
           MAX(created_at) AS latest_at
         FROM support_tickets
         WHERE NULLIF(TRIM(landlord_name), '') IS NOT NULL
            OR NULLIF(TRIM(pg_room_name), '') IS NOT NULL
         GROUP BY LOWER(COALESCE(NULLIF(TRIM(landlord_name), ''), NULLIF(TRIM(pg_room_name), ''), 'Unspecified Landlord / PG'))
         HAVING COUNT(*) FILTER (WHERE category = 'dispute') > 0
         ORDER BY dispute_count DESC, active_count DESC, latest_at DESC
         LIMIT 12`
      )
    ]);

    const tickets = ticketsRes.rows.map(mapSupportTicketRow);
    const summary = {
      total: tickets.length,
      open: tickets.filter((t) => t.status === 'open').length,
      inProgress: tickets.filter((t) => t.status === 'in_progress').length,
      resolved: tickets.filter((t) => t.status === 'resolved').length,
      disputes: tickets.filter((t) => t.category === 'dispute').length,
      parentCheckups: tickets.filter((t) => t.category === 'parent').length,
      frro: tickets.filter((t) => t.category === 'frro').length,
      general: tickets.filter((t) => t.category === 'general').length
    };

    const flaggedLandlords = landlordsRes.rows.map((r) => ({
      label: r.label,
      landlordName: r.landlord_name || '',
      landlordPhone: r.landlord_phone || '',
      pgRoomName: r.pg_room_name || '',
      totalTickets: Number(r.total_tickets || 0),
      disputeCount: Number(r.dispute_count || 0),
      activeCount: Number(r.active_count || 0),
      latestAt: r.latest_at ? new Date(r.latest_at).toISOString() : undefined
    }));

    res.json({
      success: true,
      data: tickets,
      summary,
      flaggedLandlords
    });
  } catch (err) {
    console.error('[Support] Error fetching admin support tickets:', err);
    res.status(500).json({ success: false, message: 'Failed to load support tickets from Neon Postgres.' });
  }
});

// PATCH /api/admin/support-tickets/:id — Update ticket status, admin review notes, or landlord tag
app.patch('/api/admin/support-tickets/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNotes, landlordName } = req.body || {};

    const existingRes = await pool.query(
      `SELECT id, status, admin_notes, landlord_name, resolved_at FROM support_tickets WHERE id = $1 LIMIT 1`,
      [id]
    );
    if (!existingRes.rows[0]) {
      return res.status(404).json({ success: false, message: 'Support ticket not found.' });
    }

    const current = existingRes.rows[0];
    const nextStatus = status !== undefined ? String(status).toLowerCase() : current.status;
    if (!VALID_SUPPORT_STATUSES.has(nextStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    const nextNotes = adminNotes !== undefined ? String(adminNotes).trim().slice(0, 2000) : current.admin_notes;
    const nextLandlord = landlordName !== undefined ? String(landlordName).trim().slice(0, 160) : current.landlord_name;
    const nextResolvedAt = nextStatus === 'resolved'
      ? (current.resolved_at || new Date().toISOString())
      : (nextStatus === 'open' || nextStatus === 'in_progress' ? null : current.resolved_at);

    const updateRes = await pool.query(
      `UPDATE support_tickets
       SET status = $2,
           admin_notes = $3,
           landlord_name = $4,
           resolved_at = $5,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, category, sender_name, contact_phone, pg_room_name,
                 landlord_name, landlord_phone, listing_id, details,
                 status, admin_notes, resolved_at, created_at, updated_at`,
      [id, nextStatus, nextNotes, nextLandlord, nextResolvedAt]
    );

    res.json({
      success: true,
      message: 'Support ticket updated.',
      data: mapSupportTicketRow(updateRes.rows[0])
    });
  } catch (err) {
    console.error('[Support] Error updating ticket:', err);
    res.status(500).json({ success: false, message: 'Failed to update support ticket.' });
  }
});

// DELETE /api/admin/support-tickets/:id — Delete a ticket permanently from Neon Postgres
app.delete('/api/admin/support-tickets/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const delRes = await pool.query(`DELETE FROM support_tickets WHERE id = $1 RETURNING id`, [id]);
    if (!delRes.rows[0]) {
      return res.status(404).json({ success: false, message: 'Support ticket not found.' });
    }
    res.json({ success: true, message: 'Support ticket deleted permanently.' });
  } catch (err) {
    console.error('[Support] Error deleting ticket:', err);
    res.status(500).json({ success: false, message: 'Failed to delete support ticket.' });
  }
});

// ==========================================
// 5. CLOUDINARY MEDIA USAGE MONITORING (ADMIN ONLY)
// ==========================================

// GET /api/admin/cloudinary/usage
app.get('/api/admin/cloudinary/usage', requireAdmin, async (req, res) => {
  if (!isCloudinaryConfigured) {
    return res.status(400).json({
      success: false,
      message: 'Cloudinary is not configured on this server.'
    });
  }

  try {
    const usageData = await cloudinary.api.usage();
    res.json({
      success: true,
      data: {
        cloudName: CLOUDINARY_CLOUD_NAME,
        plan: usageData.plan || 'Free',
        lastUpdated: usageData.last_updated,
        credits: {
          usage: usageData.credits?.usage || 0,
          limit: usageData.credits?.limit || 25,
          usedPercent: usageData.credits?.used_percent || 0
        },
        storage: {
          bytes: usageData.storage?.usage || 0,
          creditsUsage: usageData.storage?.credits_usage || 0
        },
        bandwidth: {
          bytes: usageData.bandwidth?.usage || 0,
          creditsUsage: usageData.bandwidth?.credits_usage || 0
        },
        resources: usageData.resources || 0,
        objects: usageData.objects?.usage || 0,
        requests: usageData.requests || 0,
        rateLimitRemaining: usageData.rate_limit_remaining,
        rateLimitAllowed: usageData.rate_limit_allowed
      }
    });
  } catch (err) {
    console.error('Error fetching Cloudinary usage:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch Cloudinary storage metrics',
      error: err.message
    });
  }
});

// GET /api/admin/backup-download — Streams a live JSON snapshot directly from Neon Postgres (no disk mirroring)
app.get('/api/admin/backup-download', requireAdmin, async (req, res) => {
  try {
    const listings = await getAllListings();
    const today = new Date().toISOString().split('T')[0];
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="offcampus_listings_export_${today}.json"`);
    res.send(JSON.stringify(listings, null, 2));
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error exporting listings from Neon Postgres', error: err.message });
  }
});

// Disabled legacy JSON / Cloudinary raw DB / GitHub sync endpoints
app.post('/api/admin/reconnect-cloudinary', requireAdmin, (req, res) => {
  res.status(410).json({
    success: false,
    code: 'LEGACY_SYNC_DISABLED',
    message: 'Cloudinary auto-listing reconciliation is disabled. Neon Postgres is the source of truth and Cloudinary is used strictly for media uploads.'
  });
});

app.post('/api/admin/sync-github', requireAdmin, (req, res) => {
  res.status(410).json({
    success: false,
    code: 'LEGACY_SYNC_DISABLED',
    message: 'Runtime GitHub JSON backup sync is disabled. Data is persisted directly in Neon Postgres.'
  });
});

app.post('/api/admin/backup-restore', requireAdmin, (req, res) => {
  res.status(410).json({
    success: false,
    code: 'LEGACY_SYNC_DISABLED',
    message: 'JSON file backup restoration is disabled. Manage data and snapshots directly in Neon Postgres.'
  });
});

// Serve static frontend build in production (strict single live version: no stale cached HTML/SW/manifest)
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  const noCacheHeaders = (res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  };

  app.use(
    express.static(distDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js')) {
          noCacheHeaders(res);
          res.setHeader('Service-Worker-Allowed', '/');
        } else if (filePath.endsWith('.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          noCacheHeaders(res);
        } else if (filePath.endsWith('index.html')) {
          noCacheHeaders(res);
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path === '/healthz') {
      return next();
    }
    noCacheHeaders(res);
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = app.listen(PORT, () => {
  console.log(`Off-Campus Housing Server running on http://localhost:${PORT} (Neon Postgres backend)`);
});
server.requestTimeout = 15 * 60 * 1000; // 15 minutes for large 500MB local-fallback uploads
server.headersTimeout = 65000;
