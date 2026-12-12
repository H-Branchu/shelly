const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export type Greeting = {
  id: number;
  name: string;
  message: string;
  created_at: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status} ${res.statusText}`);
  }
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
};
