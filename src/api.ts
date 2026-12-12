const LOCAL_API = "http://127.0.0.1:8000/api";
const API_URL =
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV || "__TAURI_INTERNALS__" in window ? LOCAL_API : "/api");

export type Greeting = {
  id: number;
  name: string;
  message: string;
  created_at: string;
};

export type User = {
  id: number;
  username: string;
  display_name: string;
};

export type AuthResponse = { token: string; user: User };

const TOKEN_KEY = "shelly.token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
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
  const token = tokenStore.get();
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) {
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

  signup: (username: string, password: string, display_name?: string) =>
    request<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ username, password, display_name: display_name || null }),
    }),
  login: (username: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<User>("/auth/me"),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
};
