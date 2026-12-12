const LOCAL_API = "http://127.0.0.1:8000/api";
const API_URL =
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV || "__TAURI_INTERNALS__" in window ? LOCAL_API : "/api");

/** Give up on a request after this long (festival wifi can hang forever). */
const REQUEST_TIMEOUT_MS = 15_000;

export type Greeting = {
  id: number;
  name: string;
  message: string;
  created_at: string;
};

export type BatteryReading = {
  id: number;
  device_name: string;
  level: number;
  charging: boolean;
  note: string;
  recorded_at: string;
};

export type BatteryReadingCreate = {
  device_name: string;
  level: number;
  charging: boolean;
  note?: string;
};

export type NotificationItem = {
  id: number;
  client_id: string;
  title: string;
  body: string;
  delivered: boolean;
  created_at: string;
};

export type User = {
  id: number;
  username: string;
  display_name: string;
  avatar_url?: string | null;
};

export type AuthResponse = { token: string; user: User };

export type UserStats = {
  user_id: number;
  steps: number;
  sleep_hours: number;
  water_ml: number;
  updated_at: string;
};

export type StatsUpdate = {
  steps?: number;
  sleep_hours?: number;
  water_ml?: number;
};

export type StatsRow = UserStats & {
  username: string;
  display_name: string;
};

/**
 * Everything the app saves on the device uses keys starting with "shelly.".
 * Logout wipes all of them, so put cached personal data (health, location, crew)
 * under this prefix too.
 */
export const STORAGE_PREFIX = "shelly.";
const TOKEN_KEY = `${STORAGE_PREFIX}token`;
const USER_KEY = `${STORAGE_PREFIX}user`;

export const session = {
  token: () => localStorage.getItem(TOKEN_KEY),
  /** The last known user, so the app opens offline without a network check. */
  cachedUser: (): User | null => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
    } catch {
      return null;
    }
  },
  save: (token: string, user: User) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  saveUser: (user: User) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  /** Remove the token AND every other piece of Shelly data stored on this device. */
  wipe: () => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(STORAGE_PREFIX) && key !== `${STORAGE_PREFIX}lang`) {
        localStorage.removeItem(key);
      }
    }
  },
};

/** Error carrying the HTTP status and the backend's `detail` message. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The request never reached the server, or it timed out. */
export class NetworkError extends Error {}

let onUnauthorized: (() => void) | null = null;
/** Called when the server says our token is no longer valid (expired, revoked, account deleted). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body.detail === "string") return body.detail;
    // FastAPI validation errors: [{ msg: "..." }, ...]
    if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      return String(body.detail[0].msg).replace(/^Value error, /, "");
    }
  } catch {
    // not JSON
  }
  return `Request failed: ${res.status} ${res.statusText}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = session.token();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new NetworkError("network");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    // A logged-in request rejected as 401 means the session is dead: log out.
    if (res.status === 401 && token && !path.startsWith("/auth/login")) onUnauthorized?.();
    throw new ApiError(res.status, await errorMessage(res));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string }>("/health"),
  listGreetings: () => request<Greeting[]>("/greetings"),
  createGreeting: (name: string) =>
    request<Greeting>("/greetings", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  listBatteryReadings: (deviceName?: string) => {
    const query = deviceName ? `?device_name=${encodeURIComponent(deviceName)}` : "";
    return request<BatteryReading[]>(`/battery${query}`);
  },
  createBatteryReading: (reading: BatteryReadingCreate) =>
    request<BatteryReading>("/battery", {
      method: "POST",
      body: JSON.stringify(reading),
    }),
  deleteBatteryReading: (id: number) =>
    request<void>(`/battery/${id}`, { method: "DELETE" }),

  signup: (username: string, password: string, display_name: string, is_16_or_older: boolean) =>
    request<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        username,
        password,
        display_name: display_name || null,
        is_16_or_older,
      }),
    }),
  login: (username: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<User>("/auth/me"),
  updateAvatar: (avatar_url: string) =>
    request<User>("/auth/avatar", {
      method: "PATCH",
      body: JSON.stringify({ avatar_url }),
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  deleteAccount: (password: string) =>
    request<void>("/auth/delete-account", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  demoAccounts: () => request<User[]>("/auth/demo"),
  demoLogin: (username: string) =>
    request<AuthResponse>(`/auth/demo/${encodeURIComponent(username)}`, { method: "POST" }),

  sendNotification: (client_id: string, title: string, body: string) =>
    request<NotificationItem>("/notifications", {
      method: "POST",
      body: JSON.stringify({ client_id, title, body }),
    }),
  pollNotifications: (client_id: string) =>
    request<NotificationItem[]>(`/notifications/${encodeURIComponent(client_id)}/pending`),

  /** Push this user's stats. Send only what a native feature actually has. */
  pushStats: (update: StatsUpdate) =>
    request<UserStats>("/stats", { method: "POST", body: JSON.stringify(update) }),
  myStats: () => request<UserStats>("/stats/me"),
  statsTable: () => request<StatsRow[]>("/stats"),
  statsConsent: () => request<{ shared: boolean }>("/stats/consent"),
  setStatsConsent: (shared: boolean) =>
    request<{ shared: boolean }>("/stats/consent", {
      method: "POST",
      body: JSON.stringify({ shared }),
    }),
};

// --- crews -------------------------------------------------------------------

export type CrewMember = {
  id: number;
  username: string;
  display_name: string;
  is_owner: boolean;
  joined_at: string;
};

export type Crew = {
  id: number;
  name: string;
  owner_id: number;
  invite_code: string;
  invite_expires_at: string;
  max_size: number;
  members: CrewMember[];
};

export const crewApi = {
  get: () => request<Crew | null>("/crew"),
  create: (name: string) =>
    request<Crew>("/crew", { method: "POST", body: JSON.stringify({ name }) }),
  join: (code: string) =>
    request<Crew>("/crew/join", { method: "POST", body: JSON.stringify({ code }) }),
  rename: (name: string) =>
    request<Crew>("/crew", { method: "PATCH", body: JSON.stringify({ name }) }),
  newInvite: () => request<Crew>("/crew/invite", { method: "POST" }),
  disband: () => request<void>("/crew/disband", { method: "POST" }),
  leave: () => request<void>("/crew/leave", { method: "POST" }),
  removeMember: (id: number) => request<Crew>(`/crew/members/${id}`, { method: "DELETE" }),
};

// --- live crew locations -----------------------------------------------------

export type CrewMemberLocation = {
  user_id: number;
  username: string;
  display_name: string;
  lat: number;
  lon: number;
  accuracy: number | null;
  updated_at: string;
};

export type CrewMeetupPin = {
  label: string;
  note: string;
  lat: number;
  lon: number;
  set_by_name: string;
  updated_at: string;
};

export const locationApi = {
  update: (lat: number, lon: number, accuracy?: number | null) =>
    request<CrewMemberLocation>("/location", {
      method: "PUT",
      body: JSON.stringify({ lat, lon, accuracy: accuracy ?? null }),
    }),
  /** Forget my position now ("Stop sharing"). Idempotent server-side. */
  clear: () => request<void>("/location", { method: "DELETE" }),
  crewLocations: () => request<CrewMemberLocation[]>("/crew/locations"),
  getMeetup: () => request<CrewMeetupPin | null>("/crew/meetup"),
  setMeetup: (pin: { label: string; note?: string; lat: number; lon: number }) =>
    request<CrewMeetupPin>("/crew/meetup", {
      method: "PUT",
      body: JSON.stringify({
        label: pin.label,
        note: pin.note ?? "",
        lat: pin.lat,
        lon: pin.lon,
      }),
    }),
  clearMeetup: () => request<void>("/crew/meetup", { method: "DELETE" }),
};

// --- crew alerts ----------------------------------------------------------------

export type AlertKind = "sos" | "water" | "on_stage" | "meet_up";

export type AlertRequest = {
  /** Picked by the phone, so a retry after a signal drop is never sent twice. */
  id: string;
  kind: AlertKind;
  /** When the button was pressed (the alert may wait on the phone for signal). */
  pressed_at: string;
  latitude?: number;
  longitude?: number;
  accuracy_m?: number;
  /** When that location was taken (SOS may send your last known one). */
  located_at?: string;
};

export type AlertResult = {
  id: string;
  kind: AlertKind;
  /** sent: your crew was notified · expired: waited too long for signal · duplicate: you just sent it */
  status: "sent" | "expired" | "duplicate";
  sent_to: number;
  pressed_at: string;
  sent_at: string;
};

export const alertsApi = {
  send: (alert: AlertRequest) =>
    request<AlertResult>("/alerts", { method: "POST", body: JSON.stringify(alert) }),
};
