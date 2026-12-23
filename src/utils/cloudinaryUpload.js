// Direct browser-to-Cloudinary signed upload helper
// Uploads videos & images directly to Cloudinary (with 6MB chunking for large videos)
// so Render's proxy/container never hits HTTP timeouts or memory limits.

const CHUNK_SIZE_BYTES = 6 * 1024 * 1024; // 6MB chunks (Cloudinary minimum is 5MB)
const CHUNK_THRESHOLD_BYTES = 18 * 1024 * 1024; // Use chunked upload for videos > 18MB
export const MAX_VIDEO_SIZE_MB = 100; // Cloudinary Free tier per-video limit
export const MAX_IMAGE_SIZE_MB = 10; // Cloudinary Free tier per-image limit

async function requestUploadSignature(resourceType) {
  const res = await fetch('/api/cloudinary/sign-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resourceType })
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!res.ok || !data.success || !data.data) {
    const err = new Error(data.message || `Could not authorize media upload (HTTP ${res.status}).`);
    err.code = data.code || 'SIGN_FAILED';
    throw err;
  }

  return data.data;
}

function sendXhrFormData({ url, formData, headers = {}, onProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);

    Object.entries(headers).forEach(([key, val]) => {
      xhr.setRequestHeader(key, val);
    });

    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress(evt.loaded, evt.total);
        }
      };
    }

    xhr.onload = () => {
      let parsed = {};
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        parsed = {};
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(parsed);
      } else {
        const msg =
          parsed?.error?.message ||
          parsed?.message ||
          `Cloudinary rejected upload (HTTP ${xhr.status}).`;
        reject(new Error(msg));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading media to Cloudinary. Check your internet connection and retry.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Upload timed out. Please try again on a stable connection or use a smaller clip.'));
    };

    xhr.timeout = 5 * 60 * 1000; // 5 minutes per request/chunk
    xhr.send(formData);
  });
}

export async function uploadMediaDirectToCloudinary(file, { resourceType = 'video', label = 'Media', onProgress } = {}) {
  if (!file) return null;

  const sizeMb = file.size / (1024 * 1024);
  const maxMb = resourceType === 'image' ? MAX_IMAGE_SIZE_MB : MAX_VIDEO_SIZE_MB;
  if (sizeMb > maxMb) {
    throw new Error(
      `${label} is ${sizeMb.toFixed(1)} MB, which exceeds Cloudinary's ${maxMb} MB per-file limit. Please trim or compress it before uploading.`
    );
  }

  const sig = await requestUploadSignature(resourceType);

  // Single-request direct upload (images & videos <= 18MB)
  if (resourceType !== 'video' || file.size <= CHUNK_THRESHOLD_BYTES) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('api_key', sig.apiKey);
    fd.append('timestamp', String(sig.timestamp));
    fd.append('signature', sig.signature);
    fd.append('folder', sig.folder);

    const result = await sendXhrFormData({
      url: sig.uploadUrl,
      formData: fd,
      onProgress: (loaded, total) => {
        if (onProgress) onProgress(Math.min(100, Math.round((loaded / total) * 100)));
      }
    });

    if (!result?.secure_url) {
      throw new Error(`${label} upload completed without a valid Cloudinary URL.`);
    }

    return {
      url: result.secure_url,
      publicId: result.public_id || null
    };
  }

  // Chunked direct upload for larger videos (> 18MB) using 6MB slices
  const uniqueUploadId = `oc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const totalSize = file.size;
  let start = 0;
  let finalResult = null;

  while (start < totalSize) {
    // Ensure remaining tail isn't smaller than Cloudinary's 5MB minimum chunk rule unless it's the final chunk
    let end = Math.min(start + CHUNK_SIZE_BYTES, totalSize);
    const remainingAfter = totalSize - end;
    if (remainingAfter > 0 && remainingAfter < 1024 * 1024) {
      end = totalSize;
    }

    const chunkBlob = file.slice(start, end);
    const fd = new FormData();
    fd.append('file', chunkBlob, file.name);
    fd.append('api_key', sig.apiKey);
    fd.append('timestamp', String(sig.timestamp));
    fd.append('signature', sig.signature);
    fd.append('folder', sig.folder);

    const chunkStart = start;
    const chunkLen = end - start;

    finalResult = await sendXhrFormData({
      url: sig.uploadUrl,
      formData: fd,
      headers: {
        'X-Unique-Upload-Id': uniqueUploadId,
        'Content-Range': `bytes ${chunkStart}-${end - 1}/${totalSize}`
      },
      onProgress: (loaded, total) => {
        if (onProgress) {
          const uploadedSoFar = chunkStart + Math.min(chunkLen, (loaded / Math.max(total, 1)) * chunkLen);
          onProgress(Math.min(100, Math.round((uploadedSoFar / totalSize) * 100)));
        }
      }
    });

    start = end;
  }

  if (!finalResult?.secure_url) {
    throw new Error(`${label} chunked upload finished without a valid Cloudinary URL.`);
  }

  return {
    url: finalResult.secure_url,
    publicId: finalResult.public_id || null
  };
}
