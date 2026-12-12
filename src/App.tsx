import { useCallback, useEffect, useState } from "react";
import reactLogo from "./assets/react.svg";
import { api, type Greeting } from "./api";
import "./App.css";

function App() {
  const [name, setName] = useState("");
  const [greetings, setGreetings] = useState<Greeting[]>([]);
  const [online, setOnline] = useState<boolean | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      await api.health();
      setGreetings(await api.listGreetings());
      setOnline(true);
      setError("");
    } catch (e) {
      setOnline(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function greet() {
    if (!name.trim()) return;
    try {
      await api.createGreeting(name.trim());
      setName("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <main className="container">
      <h1>Welcome to Tauri + React</h1>

      <div className="row">
        <a href="https://vite.dev" target="_blank">
          <img src="/vite.svg" className="logo vite" alt="Vite logo" />
        </a>
        <a href="https://tauri.app" target="_blank">
          <img src="/tauri.svg" className="logo tauri" alt="Tauri logo" />
        </a>
        <a href="https://react.dev" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>

      <p>
        Backend:{" "}
        {online === null ? "checking…" : online ? "connected ✅" : "offline ❌"}
      </p>

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          greet();
        }}
      >
        <input
          id="greet-input"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Enter a name..."
        />
        <button type="submit" disabled={!online}>
          Greet
        </button>
      </form>

      {error && <p role="alert">{error}</p>}

      <ul className="greetings">
        {greetings.map((g) => (
          <li key={g.id}>{g.message}</li>
        ))}
      </ul>
    </main>
  );
}

export default App;
