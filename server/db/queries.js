import { pool, withTransaction } from './pool.js';

export const cleanPhone = (str) => {
  if (!str) return '';
  return String(str).replace(/[^\d]/g, '');
};

export const isPhoneMatch = (p1, p2) => {
  const d1 = cleanPhone(p1);
  const d2 = cleanPhone(p2);
  if (!d1 || !d2) return false;
  if (d1 === d2) return true;
  if (d1.length >= 10 && d2.length >= 10) {
    return d1.slice(-10) === d2.slice(-10);
  }
  return false;
};

export const sanitizeUser = (user) => {
  if (!user) return null;
  const { password: _pw, sessionToken: _tok, ...safeUser } = user;
  return safeUser;
};

export const mapUserRow = (row) => {
  if (!row) return null;
  const version = Number(row.session_version ?? 0) || 0;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    password: row.password,
    role: row.role,
    area: row.area || '',
    status: row.status || 'active',
    suspendedUntil: row.suspended_until ? new Date(row.suspended_until).toISOString() : undefined,
    suspensionReason: row.suspension_reason || undefined,
    suspendedAt: row.suspended_at ? new Date(row.suspended_at).toISOString() : undefined,
    removedAt: row.removed_at ? new Date(row.removed_at).toISOString() : undefined,
    sessionVersion: version,
    tokenVersion: version,
    sessionToken: row.session_token || undefined,
    sessionExpiresAt: row.session_expires_at != null ? Number(row.session_expires_at) : undefined,
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : undefined,
    credentialsUpdatedAt: row.credentials_updated_at ? new Date(row.credentials_updated_at).toISOString() : undefined,
    previousPhones: Array.isArray(row.previous_phones) ? row.previous_phones : [],
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined
  };
};

export const mapApplicationRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
    area: row.area || 'City Student Hub',
    experience: row.experience || '',
    password: row.password,
    status: row.status || 'pending',
    reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined
  };
};

export const mapDeleteRequestRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    listingId: row.listing_id,
    listingTitle: row.listing_title || '',
    listingRent: row.listing_rent != null ? Number(row.listing_rent) : null,
    listingAddress: row.listing_address || '',
    listingImage: row.listing_image || '',
    agentId: row.agent_id || undefined,
    agentName: row.agent_name || '',
    agentPhone: row.agent_phone || '',
    reason: row.reason,
    status: row.status || 'pending',
    reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined
  };
};

export const mapCredentialAlertRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    agentId: row.agent_id || undefined,
    agentName: row.agent_name || 'House Agent',
    previousPhone: row.previous_phone || '',
    newPhone: row.new_phone || '',
    changedPhone: Boolean(row.changed_phone),
    changedPassword: Boolean(row.changed_password),
    flaggedForOldAccountDeletion: Boolean(row.flagged_for_old_account_deletion),
    status: row.status || 'pending',
    removedRecordsCount: Number(row.removed_records_count || 0),
    resolvedAt: row.resolved_at ? new Date(row.resolved_at).toISOString() : undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined
  };
};

export const mapSupportTicketRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    category: row.category || 'general',
    senderName: row.sender_name || '',
    contactPhone: row.contact_phone || '',
    pgRoomName: row.pg_room_name || '',
    landlordName: row.landlord_name || '',
    landlordPhone: row.landlord_phone || '',
    listingId: row.listing_id || null,
    details: row.details || '',
    status: row.status || 'open',
    adminNotes: row.admin_notes || '',
    resolvedAt: row.resolved_at ? new Date(row.resolved_at).toISOString() : undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined
  };
};

export const assembleListings = (listingRows, mediaRows) => {
  const mediaByListing = new Map();
  for (const m of mediaRows) {
    if (!mediaByListing.has(m.listing_id)) {
      mediaByListing.set(m.listing_id, []);
    }
    mediaByListing.get(m.listing_id).push(m);
  }

  return listingRows.map((row) => {
    const mediaList = mediaByListing.get(row.id) || [];
    const sleeping = mediaList.find(m => m.media_kind === 'video' && m.section === 'sleeping');
    const kitchen = mediaList.find(m => m.media_kind === 'video' && m.section === 'kitchen');
    const washing = mediaList.find(m => m.media_kind === 'video' && m.section === 'washing');
    const sectionOrder = { cover: 0, sleeping: 1, kitchen: 2, washing: 3 };
    const images = mediaList
      .filter(m => m.media_kind === 'image')
      .sort((a, b) => (sectionOrder[a.section] ?? 99) - (sectionOrder[b.section] ?? 99))
      .map(m => m.url);

    const videoTree = {
      root: { id: 'sleeping_room', title: 'Sleeping Room', role: 'root', url: sleeping?.url || '' },
      left: { id: 'kitchen', title: 'Kitchen', role: 'left', url: kitchen?.url || '' },
      right: { id: 'washing_room', title: 'Washing Room', role: 'right', url: washing?.url || '' }
    };

    const primaryVideoUrl = videoTree.root.url || videoTree.left.url || videoTree.right.url || '';

    return {
      id: row.id,
      title: row.title,
      description: row.description || '',
      rentAmount: Number(row.rent_amount),
      electricityPerUnit: Number(row.electricity_per_unit ?? 8),
      priceGroup: row.price_group || 'standard',
      status: row.status || 'available',
      isBooked: Boolean(row.is_booked),
      landlordAtPG: Boolean(row.landlord_at_pg),
      landlordName: row.landlord_name || '',
      landlordPhone: row.landlord_phone || '',
      electricityBackup: Boolean(row.electricity_backup),
      acRoom: Boolean(row.ac_room),
      waterGeyser: Boolean(row.water_geyser),
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      address: row.address || '',
      videoUrl: primaryVideoUrl,
      videoTree,
      images,
      media: mediaList.map(m => ({
        id: Number(m.id),
        mediaKind: m.media_kind,
        section: m.section,
        url: m.url,
        publicId: m.public_id || null
      })),
      customCategories: Array.isArray(row.custom_categories) ? row.custom_categories : [],
      agentId: row.agent_id || undefined,
      agentName: row.agent_name || '',
      agentPhone: row.agent_phone || '',
      statusUpdatedAt: row.status_updated_at ? new Date(row.status_updated_at).toISOString() : undefined,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined
    };
  });
};

const USER_COLUMNS = `
  id, name, phone, password, role, area, status,
  suspended_until, suspension_reason, suspended_at, removed_at,
  session_version, session_token, session_expires_at,
  last_login_at, credentials_updated_at, previous_phones, created_at
`;

const LISTING_COLUMNS = `
  id, title, description, rent_amount, electricity_per_unit, price_group,
  status, is_booked, landlord_at_pg, landlord_name, landlord_phone,
  electricity_backup, ac_room, water_geyser, latitude, longitude, address,
  custom_categories, agent_id, agent_name, agent_phone,
  status_updated_at, updated_at, created_at
`;

const MEDIA_COLUMNS = `
  id, listing_id, media_kind, section, url, public_id, created_at
`;

export const getAllUsers = async () => {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM users ORDER BY created_at ASC`);
  return rows.map(mapUserRow);
};

export const findUserById = async (id) => {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1 LIMIT 1`, [id]);
  return mapUserRow(rows[0]);
};

export const findUserByToken = async (token) => {
  const { rows } = await pool.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE session_token = $1 LIMIT 1`,
    [token]
  );
  return mapUserRow(rows[0]);
};

export const findUserByTokenOrId = async (token, tokenUserId) => {
  if (!token && !tokenUserId) return null;
  if (!tokenUserId) {
    return findUserByToken(token);
  }
  const { rows } = await pool.query(
    `SELECT ${USER_COLUMNS}
     FROM users
     WHERE session_token = $1 OR id = $2
     ORDER BY (session_token = $1) DESC
     LIMIT 1`,
    [token, tokenUserId]
  );
  return mapUserRow(rows[0]);
};

export const findUserByPhone = async (phone) => {
  const users = await getAllUsers();
  return users.find(u => isPhoneMatch(u.phone, phone)) || null;
};

export const reactivateUserSuspension = async (userId) => {
  await pool.query(
    `UPDATE users
     SET status = 'active', suspended_until = NULL, suspension_reason = NULL, suspended_at = NULL
     WHERE id = $1`,
    [userId]
  );
};

export const getAllListings = async () => {
  const [listingsRes, mediaRes] = await Promise.all([
    pool.query(`SELECT ${LISTING_COLUMNS} FROM listings ORDER BY created_at DESC`),
    pool.query(`SELECT ${MEDIA_COLUMNS} FROM listing_media ORDER BY id ASC`)
  ]);
  if (listingsRes.rows.length === 0) {
    return [];
  }
  return assembleListings(listingsRes.rows, mediaRes.rows);
};

export const getListingById = async (id) => {
  const [listingRes, mediaRes] = await Promise.all([
    pool.query(`SELECT ${LISTING_COLUMNS} FROM listings WHERE id = $1 LIMIT 1`, [id]),
    pool.query(`SELECT ${MEDIA_COLUMNS} FROM listing_media WHERE listing_id = $1 ORDER BY id ASC`, [id])
  ]);
  if (!listingRes.rows[0]) return null;
  return assembleListings(listingRes.rows, mediaRes.rows)[0];
};

// Check whether an identical room (title + rent + address) or already-uploaded sleeping room video is already listed
export const findDuplicateListing = async ({ title, rentAmount, address, sleepingVideoUrl } = {}) => {
  const cleanTitle = String(title || '').trim();
  const cleanAddress = String(address || 'Near Student University Hub').trim();
  const numericRent = Number(rentAmount);
  const cleanVideoUrl = String(sleepingVideoUrl || '').trim();

  const { rows } = await pool.query(
    `SELECT l.id, l.title, 'room' AS match_type
     FROM listings l
     WHERE LOWER(TRIM(l.title)) = LOWER($1)
       AND l.rent_amount = $2
       AND LOWER(TRIM(l.address)) = LOWER($3)
     UNION ALL
     SELECT l.id, l.title, 'video' AS match_type
     FROM listing_media m
     JOIN listings l ON l.id = m.listing_id
     WHERE $4 <> ''
       AND m.media_kind = 'video'
       AND m.section = 'sleeping'
       AND m.url = $4
     LIMIT 1`,
    [cleanTitle, Number.isFinite(numericRent) ? numericRent : -1, cleanAddress, cleanVideoUrl]
  );

  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    title: rows[0].title,
    matchType: rows[0].match_type
  };
};

// Atomic single-batch listing + media creation (1 INSERT listings + 1 UNNEST batch INSERT listing_media, zero post-insert SELECTs)
export const createListingWithMedia = async (listingValues, mediaEntries = []) => {
  const validMedia = mediaEntries.filter((m) => Boolean(m?.url));
  const mediaKinds = validMedia.map((m) => m.mediaKind);
  const sections = validMedia.map((m) => m.section);
  const urls = validMedia.map((m) => m.url);
  const publicIds = validMedia.map((m) => m.publicId || null);

  return withTransaction(async (client) => {
    const listingRes = await client.query(
      `INSERT INTO listings (
         id, title, description, rent_amount, electricity_per_unit, price_group,
         status, is_booked, landlord_at_pg, landlord_name, landlord_phone,
         electricity_backup, ac_room, water_geyser, latitude, longitude, address,
         custom_categories, agent_id, agent_name, agent_phone
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, ($7 <> 'available'), $8, $9, $10,
         $11, $12, $13, $14, $15, $16,
         $17::jsonb, $18, $19, $20
       )
       RETURNING ${LISTING_COLUMNS}`,
      listingValues
    );

    let mediaRows = [];
    if (validMedia.length > 0) {
      const mediaRes = await client.query(
        `INSERT INTO listing_media (listing_id, media_kind, section, url, public_id)
         SELECT $1, m.media_kind, m.section, m.url, m.public_id
         FROM unnest($2::text[], $3::text[], $4::text[], $5::text[])
           AS m(media_kind, section, url, public_id)
         RETURNING ${MEDIA_COLUMNS}`,
        [listingValues[0], mediaKinds, sections, urls, publicIds]
      );
      mediaRows = mediaRes.rows;
    }

    return assembleListings(listingRes.rows, mediaRows)[0];
  });
};

export const getListingMediaRows = async (listingId) => {
  const { rows } = await pool.query(
    `SELECT id, media_kind, section, url, public_id
     FROM listing_media
     WHERE listing_id = $1`,
    [listingId]
  );
  return rows;
};
