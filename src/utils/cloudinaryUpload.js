// Direct browser-to-Cloudinary signed upload helper
// Optimized for high-throughput parallel uploads up to 500MB per video section:
// - Single batched upload signature (video + image) with clean invalidation on any failure
// - Adaptive chunking (10MB default / 6MB on slow cellular) with fresh X-Unique-Upload-Id per session
// - Clean full-session reset on chunk drop or Content-Range conflict (never reuses a conflicted upload ID)
// - Client-side cover photo resizing/compression (WebP/JPEG) for near-instant image uploads
// - Byte-weighted parallel progress, live throughput (MB/s), and ETA reporting

import { invalidateListingsCache } from './cacheInvalidation.js';

const MB = 1024 * 1024;

// Cloudinary minimum non-final chunk size is 5MB; 10MB balances speed and mobile/Wi-Fi reliability
const MIN_CLOUDINARY_CHUNK_BYTES = 5 * MB;
const DEFAULT_CHUNK_SIZE_BYTES = 10 * MB;
const SLOW_NET_CHUNK_SIZE_BYTES = 6 * MB;
const SINGLE_UPLOAD_THRESHOLD_BYTES = 20 * MB; // Files <= 20MB upload in one single POST
const MAX_UPLOAD_RETRIES = 3;
const SIGNATURE_CACHE_TTL_MS = 40 * 60 * 1000; // Cloudinary signatures stay valid for 60 min

export const MAX_VIDEO_SIZE_MB = 500; // 500MB per video section (Sleeping / Kitchen / Washing)
export const MAX_IMAGE_SIZE_MB = 25; // Pre-compression cover photo selection limit

let cachedBatchSignature = null;
let cachedBatchSignatureAt = 0;

function generateUniqueUploadId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `oc_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `oc_${Date.now()}_${Math.random().toString(36).slice(2, 12)}_${Math.random().toString(36).slice(2, 8)}`;
}

function getAdaptiveChunkSize() {
  if (typeof navigator !== 'undefined' && navigator.connection) {
    const { effectiveType, downlink } = navigator.connection;
    if (
      effectiveType === '2g' ||
      effectiveType === 'slow-2g' ||
      effectiveType === '3g' ||
      (typeof downlink === 'number' && downlink > 0 && downlink < 3)
    ) {
      return SLOW_NET_CHUNK_SIZE_BYTES;
    }
  }
  return DEFAULT_CHUNK_SIZE_BYTES;
}

function getAdaptiveConcurrency(fileTasks) {
  let maxConcurrency = 3;
  if (typeof navigator !== 'undefined' && navigator.connection) {
    const { effectiveType, downlink } = navigator.connection;
    if (effectiveType === '2g' || effectiveType === 'slow-2g') {
      maxConcurrency = 1;
    } else if (effectiveType === '3g' || (typeof downlink === 'number' && downlink > 0 && downlink < 3)) {
      maxConcurrency = 2;
    }
  }
  // If multiple huge (>200MB) videos are selected simultaneously, cap at 2 concurrent streams
  const hugeVideoCount = fileTasks.filter(
    (t) => t.resourceType === 'video' && t.file && t.file.size > 200 * MB
  ).length;
  if (hugeVideoCount >= 2 && maxConcurrency > 2) {
    maxConcurrency = 2;
  }
  return maxConcurrency;
}

export function clearCachedUploadSignatures() {
  cachedBatchSignature = null;
  cachedBatchSignatureAt = 0;
}

// Clear all client-side upload & API caches so retries after a failure never encounter stale conflicts
export async function clearAllUploadCaches() {
  clearCachedUploadSignatures();
  try {
    await invalidateListingsCache();
  } catch {
    // ignore cache cleanup errors
  }
}

export async function requestBatchedUploadSignatures({ forceRefresh = false, signal } = {}) {
  const now = Date.now();
  if (!forceRefresh && cachedBatchSignature && now - cachedBatchSignatureAt < SIGNATURE_CACHE_TTL_MS) {
    return cachedBatchSignature;
  }

  const res = await fetch('/api/cloudinary/sign-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ resourceType: 'video', batch: true }),
    signal
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!res.ok || !data.success || !data.data) {
    clearCachedUploadSignatures();
    const err = new Error(data.message || `Could not authorize media upload (HTTP ${res.status}).`);
    err.code = data.code || 'SIGN_FAILED';
    err.status = res.status;
    throw err;
  }

  const payload = data.data;
  const signatures = payload.signatures
    ? payload.signatures
    : {
        video: payload,
        image: null
      };

  cachedBatchSignature = signatures;
  cachedBatchSignatureAt = now;
  return signatures;
}

async function requestUploadSignature(resourceType, { forceRefresh = false, signal } = {}) {
  const batched = await requestBatchedUploadSignatures({ forceRefresh, signal });
  if (batched?.[resourceType]) {
    return batched[resourceType];
  }

  // Fallback for older server instances that don't return batched signatures
  const res = await fetch('/api/cloudinary/sign-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ resourceType }),
    signal
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!res.ok || !data.success || !data.data) {
    clearCachedUploadSignatures();
    const err = new Error(data.message || `Could not authorize media upload (HTTP ${res.status}).`);
    err.code = data.code || 'SIGN_FAILED';
    err.status = res.status;
    throw err;
  }

  return data.data;
}

// Client-side cover image compression (shrinks 5-15MB camera photos to ~150KB WebP/JPEG in <150ms)
export async function optimizeCoverImageFile(file) {
  if (!file || typeof window === 'undefined' || !file.type?.startsWith('image/')) {
    return file;
  }
  if (file.size <= 350 * 1024 || file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return file;
  }

  try {
    const maxDimension = 1600;
    const bitmap =
      typeof createImageBitmap === 'function'
        ? await createImageBitmap(file)
        : await new Promise((resolve, reject) => {
            const img = new Image();
            const objUrl = URL.createObjectURL(file);
            img.onload = () => {
              URL.revokeObjectURL(objUrl);
              resolve(img);
            };
            img.onerror = (e) => {
              URL.revokeObjectURL(objUrl);
              reject(e);
            };
            img.src = objUrl;
          });

    const srcWidth = bitmap.width || 0;
    const srcHeight = bitmap.height || 0;
    if (!srcWidth || !srcHeight) {
      if (typeof bitmap.close === 'function') bitmap.close();
      return file;
    }

    const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (typeof bitmap.close === 'function') bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    if (typeof bitmap.close === 'function') bitmap.close();

    const toBlobAsync = (mime, quality) =>
      new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), mime, quality));

    let compressedBlob = await toBlobAsync('image/webp', 0.82);
    let outExt = 'webp';
    if (!compressedBlob || compressedBlob.type !== 'image/webp') {
      compressedBlob = await toBlobAsync('image/jpeg', 0.84);
      outExt = 'jpg';
    }

    if (!compressedBlob || compressedBlob.size >= file.size) {
      return file;
    }

    const baseName = (file.name || 'cover').replace(/\.[^.]+$/, '');
    return new File([compressedBlob], `${baseName}.${outExt}`, {
      type: compressedBlob.type,
      lastModified: file.lastModified
    });
  } catch {
    return file;
  }
}

function sendXhrFormData({ url, formData, headers = {}, onProgress, signal }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const abortErr = new Error('Upload cancelled.');
      abortErr.name = 'AbortError';
      abortErr.code = 'ABORTED';
      return reject(abortErr);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);

    Object.entries(headers).forEach(([key, val]) => {
      xhr.setRequestHeader(key, val);
    });

    const handleAbort = () => {
      try {
        xhr.abort();
      } catch {
        // ignore
      }
      const abortErr = new Error('Upload cancelled.');
      abortErr.name = 'AbortError';
      abortErr.code = 'ABORTED';
      reject(abortErr);
    };

    if (signal) {
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    const cleanup = () => {
      if (signal) {
        signal.removeEventListener('abort', handleAbort);
      }
    };

    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress(evt.loaded, evt.total);
        }
      };
    }

    xhr.onload = () => {
      cleanup();
      let parsed = {};
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        parsed = {};
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(parsed);
      } else {
        const rawMsg =
          parsed?.error?.message ||
          parsed?.message ||
          `Cloudinary rejected upload (HTTP ${xhr.status}).`;
        const isChunkConflict = /content-range|earlier chunk/i.test(rawMsg);

        if (xhr.status === 401 || xhr.status === 403 || isChunkConflict) {
          clearCachedUploadSignatures();
        }

        const err = new Error(rawMsg);
        err.status = xhr.status;
        err.isChunkConflict = isChunkConflict;
        err.retryable =
          isChunkConflict ||
          xhr.status === 408 ||
          xhr.status === 429 ||
          xhr.status >= 500;
        reject(err);
      }
    };

    xhr.onerror = () => {
      cleanup();
      const err = new Error('Network error while uploading media to Cloudinary. Check your internet connection and retry.');
      err.retryable = true;
      reject(err);
    };

    xhr.ontimeout = () => {
      cleanup();
      const err = new Error('Upload timed out. Please try again on a stable connection.');
      err.retryable = true;
      reject(err);
    };

    xhr.timeout = 8 * 60 * 1000;
    xhr.send(formData);
  });
}

async function waitBackoff(attempt, signal) {
  const backoffMs = Math.min(5000, 900 * Math.pow(2, attempt - 1));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, backoffMs);
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          const abortErr = new Error('Upload cancelled.');
          abortErr.name = 'AbortError';
          abortErr.code = 'ABORTED';
          reject(abortErr);
        },
        { once: true }
      );
    }
  });
}

export async function uploadMediaDirectToCloudinary(
  file,
  { resourceType = 'video', label = 'Media', signature: preSigned = null, onProgress, onByteProgress, signal } = {}
) {
  if (!file) return null;

  const sizeMb = file.size / MB;
  const maxMb = resourceType === 'image' ? MAX_IMAGE_SIZE_MB : MAX_VIDEO_SIZE_MB;
  if (sizeMb > maxMb) {
    throw new Error(
      `${label} is ${sizeMb.toFixed(1)} MB, which exceeds the ${maxMb} MB per-file limit. Please trim or compress it before uploading.`
    );
  }

  // Compress large cover photos automatically before uploading
  const uploadFile = resourceType === 'image' ? await optimizeCoverImageFile(file) : file;
  const effectiveTotalBytes = uploadFile.size;

  const reportProgress = (loadedBytes) => {
    const clampedLoaded = Math.min(effectiveTotalBytes, Math.max(0, loadedBytes));
    if (onByteProgress) onByteProgress(clampedLoaded, effectiveTotalBytes);
    if (onProgress) {
      onProgress(Math.min(100, Math.round((clampedLoaded / Math.max(effectiveTotalBytes, 1)) * 100)));
    }
  };

  let sig = preSigned || (await requestUploadSignature(resourceType, { signal }));

  // Single-request direct upload (images & videos <= 20MB)
  if (resourceType !== 'video' || effectiveTotalBytes <= SINGLE_UPLOAD_THRESHOLD_BYTES) {
    let lastErr = null;
    for (let attempt = 1; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
      try {
        if (attempt > 1) {
          clearCachedUploadSignatures();
          sig = await requestUploadSignature(resourceType, { forceRefresh: true, signal });
          reportProgress(0);
        }

        const fd = new FormData();
        fd.append('file', uploadFile);
        fd.append('api_key', sig.apiKey);
        fd.append('timestamp', String(sig.timestamp));
        fd.append('signature', sig.signature);
        fd.append('folder', sig.folder);

        const result = await sendXhrFormData({
          url: sig.uploadUrl,
          formData: fd,
          signal,
          onProgress: (loaded, total) => {
            const scaled = Math.round((loaded / Math.max(total, 1)) * effectiveTotalBytes);
            reportProgress(scaled);
          }
        });

        if (!result?.secure_url) {
          throw new Error(`${label} upload completed without a valid Cloudinary URL.`);
        }

        reportProgress(effectiveTotalBytes);
        return {
          url: result.secure_url,
          publicId: result.public_id || null
        };
      } catch (err) {
        lastErr = err;
        clearCachedUploadSignatures();
        if (err?.name === 'AbortError' || err?.code === 'ABORTED' || !err?.retryable || attempt >= MAX_UPLOAD_RETRIES) {
          throw err;
        }
        await waitBackoff(attempt, signal);
      }
    }
    throw lastErr;
  }

  // Chunked direct upload for larger videos (> 20MB, up to 500MB).
  // IMPORTANT: Never retry a failed chunk with the SAME X-Unique-Upload-Id, because if Cloudinary
  // received the previous attempt before the response dropped, resending the same Content-Range
  // triggers "Content-Range conflicts with an earlier chunk of this upload".
  // Instead, on any chunk failure or conflict, clear signature cache, issue a brand-new
  // X-Unique-Upload-Id, and restart the chunked session cleanly from byte 0.
  const chunkSizeBytes = getAdaptiveChunkSize();
  let lastSessionError = null;

  for (let sessionAttempt = 1; sessionAttempt <= MAX_UPLOAD_RETRIES; sessionAttempt++) {
    if (signal?.aborted) {
      const abortErr = new Error('Upload cancelled.');
      abortErr.name = 'AbortError';
      abortErr.code = 'ABORTED';
      throw abortErr;
    }

    if (sessionAttempt > 1) {
      clearCachedUploadSignatures();
      sig = await requestUploadSignature(resourceType, { forceRefresh: true, signal });
      reportProgress(0);
    }

    const uniqueUploadId = generateUniqueUploadId();
    let start = 0;
    let finalResult = null;

    try {
      while (start < effectiveTotalBytes) {
        let end = Math.min(start + chunkSizeBytes, effectiveTotalBytes);
        const remainingAfter = effectiveTotalBytes - end;
        // Merge small final tail (< 5MB) into this chunk so we avoid an extra tiny round-trip
        // and always satisfy Cloudinary's 5MB minimum non-final chunk rule
        if (remainingAfter > 0 && remainingAfter < MIN_CLOUDINARY_CHUNK_BYTES) {
          end = effectiveTotalBytes;
        }

        const chunkStart = start;
        const chunkEnd = end;
        const chunkLen = chunkEnd - chunkStart;
        const chunkBlob = uploadFile.slice(chunkStart, chunkEnd);

        const fd = new FormData();
        fd.append('file', chunkBlob, uploadFile.name);
        fd.append('api_key', sig.apiKey);
        fd.append('timestamp', String(sig.timestamp));
        fd.append('signature', sig.signature);
        fd.append('folder', sig.folder);

        finalResult = await sendXhrFormData({
          url: sig.uploadUrl,
          formData: fd,
          signal,
          headers: {
            'X-Unique-Upload-Id': uniqueUploadId,
            'Content-Range': `bytes ${chunkStart}-${chunkEnd - 1}/${effectiveTotalBytes}`
          },
          onProgress: (loaded, total) => {
            const chunkUploaded = Math.min(chunkLen, (loaded / Math.max(total, 1)) * chunkLen);
            reportProgress(chunkStart + chunkUploaded);
          }
        });

        start = chunkEnd;
      }

      if (!finalResult?.secure_url) {
        throw new Error(`${label} chunked upload finished without a valid Cloudinary URL.`);
      }

      reportProgress(effectiveTotalBytes);
      return {
        url: finalResult.secure_url,
        publicId: finalResult.public_id || null
      };
    } catch (err) {
      lastSessionError = err;
      clearCachedUploadSignatures();
      if (
        err?.name === 'AbortError' ||
        err?.code === 'ABORTED' ||
        !err?.retryable ||
        sessionAttempt >= MAX_UPLOAD_RETRIES
      ) {
        throw err;
      }
      // Reset progress and wait before starting a completely fresh chunked upload session
      reportProgress(0);
      await waitBackoff(sessionAttempt, signal);
    }
  }

  throw lastSessionError;
}

// Parallel multi-file direct-to-Cloudinary upload orchestrator
// Always fetches fresh signatures if cache was cleared, uploads concurrently, and clears all caches on any failure
export async function uploadMediaBatchDirectToCloudinary(tasks, { onProgress, signal } = {}) {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return {};
  }

  // Pre-validate every file size before requesting signatures or sending any bytes
  for (const task of tasks) {
    const sizeMb = task.file.size / MB;
    const maxMb = task.resourceType === 'image' ? MAX_IMAGE_SIZE_MB : MAX_VIDEO_SIZE_MB;
    if (sizeMb > maxMb) {
      throw new Error(
        `${task.label} is ${sizeMb.toFixed(1)} MB, which exceeds the ${maxMb} MB per-file limit. Please trim or compress it first.`
      );
    }
  }

  // Single batched signature call covers all videos + cover image
  const signatures = await requestBatchedUploadSignatures({ signal });

  const internalAbort = new AbortController();
  const handleOuterAbort = () => internalAbort.abort();
  if (signal) {
    if (signal.aborted) {
      internalAbort.abort();
    } else {
      signal.addEventListener('abort', handleOuterAbort, { once: true });
    }
  }

  const fileState = {};
  for (const task of tasks) {
    fileState[task.key] = {
      loaded: 0,
      total: Math.max(task.file.size, 1),
      percent: 0,
      status: 'queued',
      label: task.label
    };
  }

  const startedAt = Date.now();
  let lastSampleTime = startedAt;
  let lastSampleBytes = 0;
  let smoothedBytesPerSec = 0;

  const emitAggregatedProgress = () => {
    if (!onProgress) return;
    let totalLoaded = 0;
    let totalBytes = 0;
    const perFile = {};

    for (const [key, st] of Object.entries(fileState)) {
      totalLoaded += st.loaded;
      totalBytes += st.total;
      perFile[key] = {
        percent: st.percent,
        status: st.status,
        label: st.label
      };
    }

    const now = Date.now();
    const dtSec = (now - lastSampleTime) / 1000;
    if (dtSec >= 0.35) {
      const instantSpeed = Math.max(0, (totalLoaded - lastSampleBytes) / dtSec);
      smoothedBytesPerSec =
        smoothedBytesPerSec > 0
          ? smoothedBytesPerSec * 0.65 + instantSpeed * 0.35
          : instantSpeed;
      lastSampleTime = now;
      lastSampleBytes = totalLoaded;
    }

    const overallPercent = Math.min(100, Math.round((totalLoaded / Math.max(totalBytes, 1)) * 100));
    const remainingBytes = Math.max(0, totalBytes - totalLoaded);
    const etaSeconds =
      smoothedBytesPerSec > 32 * 1024 ? Math.ceil(remainingBytes / smoothedBytesPerSec) : null;

    onProgress({
      overallPercent,
      totalLoadedBytes: totalLoaded,
      totalBytes,
      speedMbps: smoothedBytesPerSec / MB,
      etaSeconds,
      perFile
    });
  };

  const orderedTasks = [...tasks].sort((a, b) => a.file.size - b.file.size);
  const concurrency = Math.min(orderedTasks.length, getAdaptiveConcurrency(orderedTasks));

  const results = {};
  let nextIndex = 0;
  let firstError = null;

  const worker = async () => {
    while (nextIndex < orderedTasks.length && !firstError && !internalAbort.signal.aborted) {
      const task = orderedTasks[nextIndex++];
      fileState[task.key].status = 'uploading';
      emitAggregatedProgress();

      try {
        const sig = signatures?.[task.resourceType] || null;
        const uploaded = await uploadMediaDirectToCloudinary(task.file, {
          resourceType: task.resourceType,
          label: task.label,
          signature: sig,
          signal: internalAbort.signal,
          onByteProgress: (loaded, total) => {
            fileState[task.key].loaded = loaded;
            fileState[task.key].total = Math.max(total, 1);
            fileState[task.key].percent = Math.min(100, Math.round((loaded / Math.max(total, 1)) * 100));
            emitAggregatedProgress();
          }
        });
        fileState[task.key].loaded = fileState[task.key].total;
        fileState[task.key].percent = 100;
        fileState[task.key].status = 'done';
        results[task.key] = uploaded;
        emitAggregatedProgress();
      } catch (err) {
        if (!firstError) {
          const prefixedMsg = err?.message && !err.message.includes(task.label)
            ? `${task.label}: ${err.message}`
            : (err?.message || `${task.label} upload failed.`);
          const wrappedErr = new Error(prefixedMsg);
          if (err?.code) wrappedErr.code = err.code;
          if (err?.status) wrappedErr.status = err.status;
          firstError = wrappedErr;
          internalAbort.abort();
          await clearAllUploadCaches();
          throw wrappedErr;
        }
        throw err;
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    return results;
  } catch (err) {
    await clearAllUploadCaches();
    throw err;
  } finally {
    if (signal) {
      signal.removeEventListener('abort', handleOuterAbort);
    }
  }
}
