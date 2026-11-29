const apiBaseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");

if (!apiBaseUrl) {
  throw new Error("VITE_API_URL must be defined in frontend/.env");
}

export function apiUrl(path) {
  return `${apiBaseUrl}/${path.replace(/^\/+/, "")}`;
}

// Authentication uses an httpOnly cookie, so every request must include
// credentials. X-Requested-With is required by the backend on state-changing
// requests (CSRF protection) and is harmless on GET requests.
export function apiFetch(path, options = {}) {
  return fetch(apiUrl(path), {
    ...options,
    credentials: "include",
    headers: {
      "X-Requested-With": "XMLHttpRequest",
      ...options.headers,
    },
  });
}

// Same settings for axios calls.
export const apiRequestConfig = {
  withCredentials: true,
  headers: { "X-Requested-With": "XMLHttpRequest" },
};
