const configuredApi = process.env.NEXT_PUBLIC_API_URL?.trim();
const productionApi = "https://dubem-2fvb.onrender.com";

function isLocalApi(url) {
  try {
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

const apiOrigin = process.env.NODE_ENV === "production"
  ? configuredApi && !isLocalApi(configuredApi) ? configuredApi : productionApi
  : configuredApi || "http://localhost:8000";
export const API = apiOrigin.replace(/\/+$/, "");
export const DJANGO_ADMIN_URL = process.env.NEXT_PUBLIC_DJANGO_ADMIN_URL?.trim()
  || (API ? `${API}/admin/` : "");
const TOKEN_KEY = "dubem_token";
const TOKEN_CHANGE_EVENT = "dubem:token-change";

export function subscribeToToken(callback) {
  if (typeof window === "undefined") return () => {};

  const onStorage = (event) => {
    if (event.key === TOKEN_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(TOKEN_CHANGE_EVENT, callback);

  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(TOKEN_CHANGE_EVENT, callback);
  };
}

function apiBase() {
  if (!API) {
    throw new Error("Backend URL is not configured. Set NEXT_PUBLIC_API_URL to your public Django backend URL, then rebuild and redeploy.");
  }
  if (process.env.NODE_ENV === "production") {
    let apiUrl;
    try {
      apiUrl = new URL(API);
    } catch {
      throw new Error("NEXT_PUBLIC_API_URL must be a full public Django backend origin, such as https://api.example.com.");
    }
    if (["localhost", "127.0.0.1", "::1", "[::1]"].includes(apiUrl.hostname)) {
      throw new Error("NEXT_PUBLIC_API_URL points to localhost, which only exists on your own computer. Deploy Django and set it to its public HTTPS URL.");
    }
    if (apiUrl.protocol !== "https:") {
      throw new Error("NEXT_PUBLIC_API_URL must use HTTPS in production.");
    }
  }
  return API;
}

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
export const setToken = (t) => {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(TOKEN_CHANGE_EVENT));
};

// Turns Django's error shapes ({detail}, {field: [..]}, or a list) into one readable message.
function messageOf(data, status) {
  if (!data) return `Request failed (${status})`;
  if (typeof data === "string") return data;
  if (data.detail) return data.detail;
  const first = Object.values(data).flat()[0];
  return typeof first === "string" ? first : `Request failed (${status})`;
}

async function request(path, { method = "GET", body, auth = true } = {}) {
  const base = apiBase();
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = isFormData ? {} : { "Content-Type": "application/json" };
  const token = getToken();
  if (auth && token) headers.Authorization = `Token ${token}`;
  let res;
  try {
    res = await fetch(`${base}/api${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Could not reach the backend. Check that the Django API is deployed, NEXT_PUBLIC_API_URL is correct, and CORS allows this site.");
    }
    throw error;
  }
  if (res.status === 204) return null;
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error(messageOf(data, res.status));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// ---- accounts ----
export const signup = (d) => request("/auth/signup/", { method: "POST", body: d, auth: false })
  .then((r) => { setToken(r.token); return r; });
export const login = (email, password) => request("/auth/login/", { method: "POST", body: { email, password }, auth: false })
  .then((r) => { setToken(r.token); return r; });
export const googleLogin = (credential) => request("/auth/google/", { method: "POST", body: { credential }, auth: false })
  .then((r) => { setToken(r.token); return r; });
export const logout = () => request("/auth/logout/", { method: "POST" }).catch(() => {}).finally(() => setToken(null));
export const me = () => request("/auth/me/");
export const updateMe = (data) => request("/auth/me/", { method: "PATCH", body: data });
export const resendVerification = (email) => request("/auth/resend/", { method: "POST", body: { email }, auth: false });
export const requestPasswordReset = (email) => request("/auth/password-reset/", { method: "POST", body: { email }, auth: false });
export const resetPassword = (token, password) => request("/auth/password-reset/confirm/", { method: "POST", body: { token, password }, auth: false });
export const changePassword = (currentPassword, newPassword) => request("/auth/password-change/", { method: "POST", body: { currentPassword, newPassword } });
export const deleteAccount = () => request("/auth/me/", { method: "DELETE" }).then(() => setToken(null));
export const profileCv = () => request("/auth/profile-cv/");
export const uploadProfileCv = (file) => {
  const body = new FormData();
  body.append("cv_file", file);
  return request("/auth/profile-cv/", { method: "PUT", body });
};
export const deleteProfileCv = () => request("/auth/profile-cv/", { method: "DELETE" });

export async function downloadProfileCv() {
  const base = apiBase();
  const token = getToken();
  const res = await fetch(`${base}/api/auth/profile-cv/file/`, {
    headers: token ? { Authorization: `Token ${token}` } : {},
  });
  if (!res.ok) {
    let data = null;
    try { data = await res.json(); } catch { /* empty or non-JSON response */ }
    throw new Error(messageOf(data, res.status));
  }
  return res.blob();
}

// ---- board (public) ----
export const reportListing = (slug, reason, note = "") => request(`/jobs/${slug}/report/`, { method: "POST", body: { reason, note } });
export const postingTypes = () => request("/posting-types/", { auth: false });

// ---- seekers (verified email) ----
export const savedJobs = () => request("/saved/");
export const saveJob = (slug) => request(`/saved/${slug}/`, { method: "PUT" });
export const unsaveJob = (slug) => request(`/saved/${slug}/`, { method: "DELETE" });
export const alerts = () => request("/alerts/");
export const createAlert = (d) => request("/alerts/", { method: "POST", body: d });          // {name,q,type,mode,country,frequency}
export const updateAlert = (id, d) => request(`/alerts/${id}/`, { method: "PATCH", body: d }); // e.g. {on:false}
export const deleteAlert = (id) => request(`/alerts/${id}/`, { method: "DELETE" });

// ---- organizations ----
// d = {title,type,mode,country,city,employmentType,pay,payCurrency,closesAt,applyUrl,description,shareWhatsapp}
export const postListing = (d) => request("/jobs/", { method: "POST", body: d });
export const myListings = () => request("/my/jobs/");
export const updateListing = (slug, d) => request(`/jobs/${slug}/`, { method: "PATCH", body: d });
export const closeListing = (slug) => request(`/jobs/${slug}/close/`, { method: "POST" });
export const myStats = (days = 7) => request(`/my/stats/?days=${days}`);
export const myOrg = () => request("/orgs/me/");
export const updateMyOrg = (data) => request("/orgs/me/", { method: "PATCH", body: data });
export const applyToJob = (slug, formData) =>
  request(`/jobs/${encodeURIComponent(slug)}/apply/`, { method: "POST", body: formData });
export const applications = () => request("/applications/");
export const updateApplicationStatus = (id, status) =>
  request(`/applications/${id}/`, { method: "PATCH", body: { status } });

export async function downloadApplicationFile(id, kind) {
  const base = apiBase();
  const token = getToken();
  const headers = token ? { Authorization: `Token ${token}` } : {};
  const res = await fetch(`${base}/api/applications/${id}/files/${kind}/`, { headers });
  if (!res.ok) {
    let data = null;
    try { data = await res.json(); } catch { /* empty or non-JSON response */ }
    throw new Error(messageOf(data, res.status));
  }
  return res.blob();
}

// ---- admin ----
export const adminQueue = () => request("/admin/queue/");
export const approveListing = (slug) => request(`/admin/jobs/${slug}/approve/`, { method: "POST" });
export const rejectListing = (slug, reason) => request(`/admin/jobs/${slug}/reject/`, { method: "POST", body: { reason } });
export const adminAnalytics = (days = 14) => request(`/admin/analytics/?days=${days}`);

// ---- analytics (fire and forget, never breaks a page) ----
export const track = (slug, type, source) =>
  request("/events/", { method: "POST", body: { slug, type, source }, auth: false }).catch(() => {});
