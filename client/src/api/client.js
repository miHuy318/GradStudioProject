// The one place that talks to the API. Relative paths only (/api/...).
const TOKEN_KEY = 'gradstudio.token';

export const tokenStore = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* storage blocked: the user stays signed in until the page closes */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* nothing to clear */
    }
  },
};

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields || null;
  }
}

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// api('/api/bookings')
// api('/api/bookings', { method: 'POST', body: { ... } })
// api('/api/bookings/GS-1023/previews', { method: 'POST', formData })
export async function api(path, { method = 'GET', body, formData } = {}) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (formData) {
    payload = formData; // the browser sets the multipart boundary itself
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'network', 'Không kết nối được máy chủ. Hãy thử lại.');
  }

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const e = data && data.error ? data.error : {};
    if (res.status === 401 && token && path !== '/api/auth/login' && onUnauthorized) onUnauthorized();
    throw new ApiError(res.status, e.code || 'error', e.message || 'Có lỗi xảy ra. Hãy thử lại.', e.fields);
  }
  return data;
}

// A private file (an uploaded preview photo): fetched with the token, returned as a Blob.
export async function apiBlob(path) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(path, { headers });
  } catch {
    throw new ApiError(0, 'network', 'Không kết nối được máy chủ. Hãy thử lại.');
  }
  if (!res.ok) {
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(res.status, 'error', 'Không mở được ảnh này.');
  }
  return res.blob();
}
