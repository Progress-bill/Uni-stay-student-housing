const RECENT_ROOMS_KEY = 'offcampus_recent_rooms';
const MAX_RECENT_ROOMS = 8;

export function getRecentRooms() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((r) => r && r.id) : [];
  } catch {
    return [];
  }
}

export function recordRecentRoom(room) {
  if (typeof window === 'undefined' || !room || !room.id) return [];
  const entry = {
    id: room.id,
    title: room.title || 'Student Room',
    address: room.address || '',
    rentAmount: Number(room.rentAmount) || 0,
    electricityPerUnit: room.electricityPerUnit ?? 8,
    thumbnail:
      (Array.isArray(room.images) && room.images[0]) ||
      room.thumbnail ||
      '/hero-student-room.jpg',
    status: room.status || 'available',
    visitedAt: new Date().toISOString()
  };

  const existing = getRecentRooms().filter((item) => item.id !== entry.id);
  const updated = [entry, ...existing].slice(0, MAX_RECENT_ROOMS);

  try {
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }

  return updated;
}

export function removeRecentRoom(roomId) {
  if (typeof window === 'undefined' || !roomId) return [];
  const updated = getRecentRooms().filter((item) => item.id !== roomId);
  try {
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function updateRecentRoom(room) {
  if (typeof window === 'undefined' || !room || !room.id) return getRecentRooms();
  const existing = getRecentRooms();
  const exists = existing.some((item) => item.id === room.id);
  if (!exists) return existing;

  const updated = existing.map((item) =>
    item.id === room.id
      ? {
          ...item,
          title: room.title || item.title,
          address: room.address ?? item.address,
          rentAmount: Number(room.rentAmount) || item.rentAmount,
          electricityPerUnit: room.electricityPerUnit ?? item.electricityPerUnit,
          thumbnail:
            (Array.isArray(room.images) && room.images[0]) ||
            room.thumbnail ||
            item.thumbnail,
          status: room.status || item.status
        }
      : item
  );

  try {
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }

  return updated;
}
