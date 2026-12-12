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
  /** Today's wristband tallies. */
  energy_drinks: number;
  alcoholic_drinks: number;
  alcohol_units: number;
  food_items: number;
  updated_at: string;
};

export type StatsUpdate = {
  steps?: number;
  sleep_hours?: number;
  water_ml?: number;
  energy_drinks?: number;
  alcoholic_drinks?: number;
  alcohol_units?: number;
  food_items?: number;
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

/** `anonymous`: send no bearer token and never trigger the logout handler (god panel calls). */
async function request<T>(
  path: string,
  init?: RequestInit,
  opts: { anonymous?: boolean } = {},
): Promise<T> {
  const token = opts.anonymous ? null : session.token();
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
  godSync: () => request<GodSync>("/god/sync"),
  godAck: (ids: number[]) =>
    request<void>("/god/sync/ack", { method: "POST", body: JSON.stringify({ ids }) }),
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
  avatar_url?: string | null;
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

// --- shared crew Shelly (#38) ---------------------------------------------------

/** One person's own Shelly inputs, reported so the crew can share one avatar. */
export type AvatarVitalsReport = {
  uv_index: number;
  uv_exposure_minutes: number;
  in_shade: boolean;
  water_purchases: number;
  minutes_since_last_water: number;
  food_recent: number;
  energy_at_ms: number | null;
  alcohol_at_ms: number | null;
  /** Alcohol in the last 2 hours. */
  alcohol_recent: number;
  /** Last night's sleep; null when the phone can't tell. */
  sleep_hours: number | null;
};

/** The crew's Shelly as the server worked it out: what every phone draws. */
export type ShellyState = {
  base_state: string;
  health_percent: number;
  above_threshold: boolean;
  early_ticket_eligible: boolean;
  active_buffs: string[];
  active_nerfs: string[];
  conditions: string[];
  buff_remaining_min: number | null;
  crash_remaining_min: number | null;
  status_code: string;
};

export type CrewAvatar = {
  /** The crew average, or null until someone in the crew has reported. */
  vitals: AvatarVitalsReport | null;
  /** Shelly's state from those numbers, the same on every phone (null with no reports). */
  state: ShellyState | null;
  members_reporting: number;
  crew_size: number;
  crew_split_minutes: number;
  /** When the crew split up (ISO), or null while together / not enough people sharing. */
  apart_since: string | null;
  spread_m: number | null;
  members_located: number;
  /** Summed over crewmates who opted in to the stats table only. */
  totals: { steps: number; water_ml: number; members_counted: number };
};

export const crewAvatarApi = {
  get: () => request<CrewAvatar>("/crew/avatar"),
  reportVitals: (vitals: AvatarVitalsReport) =>
    request<void>("/crew/avatar/vitals", { method: "PUT", body: JSON.stringify(vitals) }),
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

// --- Beach Please wristband (SIMULATED until Beach Please gives us an API) --------

/** Money is in bani (100 bani = 1 leu). */
export type Product = {
  id: string;
  name_en: string;
  name_ro: string;
  price: number;
  /** water, soft_drink, energy_drink, alcohol, food, merch, other */
  category: string;
  volume_ml: number;
  alcohol_units: number;
};

export type TxItem = {
  product_id: string;
  name: string;
  category: string;
  quantity: number;
  unit_price: number;
  volume_ml: number;
};

export type WristbandTx = {
  id: string;
  timestamp: string;
  type: "purchase" | "refund" | "top-up";
  vendor: string;
  zone: string;
  items: TxItem[];
  total: number;
  currency: string;
  refund_of: string | null;
  refunded: boolean;
};

export type Wristband = {
  code: string;
  linked_at: string;
  /** SIMULATED DATA: comes from the fake Beach Please API. */
  simulated: boolean;
  /** Beach Please couldn't be reached; this is the last known state. */
  stale: boolean;
  last_synced_at: string | null;
  recent: WristbandTx[];
};

/** What was bought this festival day (08:00 to 08:00), refunds taken out. Plain wristband data. */
export type ConsumptionTotals = {
  scope: "me" | "crew";
  people: number;
  day_started_at: string;
  as_of: string;
  /** SIMULATED DATA: comes from the fake Beach Please API. */
  simulated: boolean;
  /** Beach Please couldn't be reached; this is the last known state. */
  stale: boolean;
  last_synced_at: string | null;
  water_ml: number;
  soft_drinks_ml: number;
  /** Energy drinks and coffee. */
  energy_drinks: number;
  alcoholic_drinks: number;
  alcohol_units: number;
  food_items: number;
  merch_items: number;
  purchases: number;
  refunds: number;
  last_water_at: string | null;
  last_food_at: string | null;
  last_alcohol_at: string | null;
  last_energy_drink_at: string | null;
};

export const wristbandApi = {
  catalog: () => request<Product[]>("/wristband/catalog"),
  get: () => request<Wristband | null>("/wristband"),
  link: (code: string) =>
    request<Wristband>("/wristband/link", { method: "POST", body: JSON.stringify({ code }) }),
  unlink: () => request<void>("/wristband", { method: "DELETE" }),
  /** Your own totals for today. Only you see these. */
  me: () => request<ConsumptionTotals>("/wristband/me"),
  /** Today's totals for your whole crew added up (no purchase lists, no per-person numbers). */
  crewTotals: () => request<ConsumptionTotals>("/wristband/crew-totals"),
};

export type SimStatus = {
  enabled: boolean;
  provider_mode: "up" | "down" | "slow";
  messy: boolean;
  festival_now: string;
  festival_day_started_at: string;
  time_scale: number;
};

export type Scenario = "hot_afternoon" | "crew_dinner" | "night_out" | "water_round";

const post = <T>(path: string, body: unknown = {}) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body) });

/** Dev & demo controls. The server answers 404 to all of these unless SHELLY_SIM/SHELLY_DEMO is on. */
export const simApi = {
  status: () => request<SimStatus>("/sim/status"),
  newWristband: () => post<Wristband>("/sim/new-wristband"),
  purchase: (productId: string, quantity = 1) =>
    post<Wristband>("/sim/purchase", { product_id: productId, quantity }),
  refund: (transactionId: string) => post<Wristband>("/sim/refund", { transaction_id: transactionId }),
  scenario: (name: Scenario) => post<SimStatus>("/sim/scenario", { name }),
  reset: (scope: "me" | "crew") => post<SimStatus>("/sim/reset", { scope }),
  clock: (body: { scale?: number; skip_hours?: number; reset?: boolean }) =>
    post<SimStatus>("/sim/clock", body),
  provider: (mode: SimStatus["provider_mode"], messy?: boolean) =>
    post<SimStatus>("/sim/provider", { mode, messy }),
};

// --- daily goals & sponsor rewards ---------------------------------------------

export type RewardKey = "water_free" | "food_15" | "ridr_20" | "food_30";

export type RewardDay = {
  day: number;
  /** ISO date the festival day starts on (it runs 08:00 to 08:00). */
  date: string;
  goal: number;
  reward: RewardKey;
  /** Logo in /sponsors, or "beach-please". */
  sponsor: string;
  status: "upcoming" | "today" | "won" | "missed";
  /** The crew's average health that day so far, or null with no data. */
  average: number | null;
  samples: number;
};

export type RewardsState = {
  festival_start: string;
  festival_days: number;
  /** 0 before the festival, 1..5 during it, 6 once it's over. */
  current_day: number;
  days: RewardDay[];
  codes: { day: number; reward: RewardKey; sponsor: string; code: string }[];
  story: { user_id: number; display_name: string; days: boolean[] }[];
  shared_today: boolean;
  giveaway_entered: boolean;
  demo: boolean;
};

export const rewardsApi = {
  get: () => request<RewardsState>("/rewards"),
  reportHealth: (percent: number) =>
    request<void>("/rewards/health", {
      method: "POST",
      body: JSON.stringify({ percent: Math.round(percent) }),
    }),
  storyShared: () => request<RewardsState>("/rewards/story", { method: "POST" }),
  setDemoDay: (day: number) =>
    request<RewardsState>("/rewards/demo/day", { method: "POST", body: JSON.stringify({ day }) }),
};

// --- god mode (demo / judging control panel) ---------------------------------

export type GodPins = Partial<{
  uv_index: number;
  uv_exposure_minutes: number;
  in_shade: boolean;
  water_purchases: number;
  minutes_since_last_water: number;
  food_recent: number;
  crew_split_minutes: number;
  steps: number;
  sleep_hours: number;
  water_ml: number;
  energy_drinks: number;
  alcoholic_drinks: number;
  alcohol_units: number;
  food_items: number;
  lat: number;
  lon: number;
}>;

export type GodPurchaseKind = "water" | "food" | "energy" | "alcohol";

/** What a phone pulls: the festival clock, its pinned values and unplayed purchases. */
export type GodSync = {
  clock_offset_ms: number;
  pins: GodPins;
  purchases: { id: number; kind: GodPurchaseKind }[];
  /** Drinks still on record (festival ms): delete the purchase and the effect goes. */
  energy_at_ms: number | null;
  alcohol_at_ms: number[];
};

export type GodUser = {
  user_id: number;
  username: string;
  display_name: string;
  is_demo: boolean;
  shared: boolean;
  steps: number;
  sleep_hours: number;
  water_ml: number;
  energy_drinks: number;
  alcoholic_drinks: number;
  alcohol_units: number;
  food_items: number;
  pins: GodPins;
  lat: number | null;
  lon: number | null;
  location_at: string | null;
};

export type GodPurchase = {
  id: number;
  user_id: number;
  username: string;
  kind: GodPurchaseKind;
  amount_ml: number | null;
  source: string;
  delivered: boolean;
  created_at: string;
};

/** A pin update: a number/bool pins the field, `null` un-pins it. */
export type GodOverride = { [K in keyof GodPins]?: GodPins[K] | null };

export type GodBulk = {
  user_ids: number[];
  override?: GodOverride;
  clear_override?: boolean;
  purchase?: { kind: GodPurchaseKind; amount_ml?: number };
  /** Several at once; `minutes_ago` back-dates them on the festival clock. */
  purchases?: { kind: GodPurchaseKind; amount_ml?: number; minutes_ago?: number }[];
  move?: { lat: number; lon: number };
  delete_purchases?: boolean;
};

/** The god panel talks to the server with the secret key only, never a user session. */
export const godApi = {
  users: (key: string) => godRequest<GodUser[]>(key, "/users"),
  setOverride: (key: string, userId: number, body: GodOverride) =>
    godRequest<GodPins>(key, `/users/${userId}/override`, { method: "PUT", body: JSON.stringify(body) }),
  clearOverride: (key: string, userId: number) =>
    godRequest<GodPins>(key, `/users/${userId}/override`, { method: "DELETE" }),
  move: (key: string, userId: number, lat: number, lon: number) =>
    godRequest<{ lat: number; lon: number }>(key, `/users/${userId}/location`, {
      method: "PUT",
      body: JSON.stringify({ lat, lon }),
    }),
  purchases: (key: string) => godRequest<GodPurchase[]>(key, "/purchases?limit=60"),
  buy: (key: string, userId: number, kind: GodPurchaseKind) =>
    godRequest<GodPurchase>(key, `/users/${userId}/purchases`, {
      method: "POST",
      body: JSON.stringify({ kind }),
    }),
  deletePurchase: (key: string, id: number) =>
    godRequest<void>(key, `/purchases/${id}`, { method: "DELETE" }),
  bulk: (key: string, body: GodBulk) =>
    godRequest<{ users: number }>(key, "/bulk", { method: "POST", body: JSON.stringify(body) }),
  clock: (key: string) => godRequest<{ offset_ms: number; version: number }>(key, "/clock"),
  setClock: (key: string, body: { offset_ms: number } | { set_to: string }) =>
    godRequest<{ offset_ms: number; version: number }>(key, "/clock", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
};

function godRequest<T>(key: string, path: string, init?: RequestInit): Promise<T> {
  return request<T>(
    `/god/panel${path}`,
    { ...init, headers: { "X-God-Key": key, ...init?.headers } },
    { anonymous: true },
  );
}
