import { useCallback, useSyncExternalStore } from "react";
import { ApiError, NetworkError, STORAGE_PREFIX } from "../api";

/** Small EN/RO dictionary for the auth screens. Easy to grow into an app-wide one. */
const strings = {
  en: {
    taglineLogin: "Welcome back. Shelly missed you (and your water bottle).",
    taglineSignup: "Make an account and adopt your festival shell.",
    login: "Log in",
    signup: "Sign up",
    username: "Username",
    usernamePlaceholder: "e.g. sunburnt_sam",
    displayName: "Display name",
    optional: "(optional)",
    displayNamePlaceholder: "What Shelly calls you",
    password: "Password",
    ageCheck: "I'm 16 or older",
    createAccount: "Create account",
    busy: "One sec…",
    offline: "You're offline. Logging in needs signal; try near the main stage wifi.",
    errNetwork: "Can't reach Shelly's server. Check your signal and try again.",
    errWrongCredentials: "Wrong username or password",
    errTaken: "That username is taken",
    errTooMany: "Too many attempts. Wait a few minutes and try again.",
    errAge: "You must be 16 or older to use Shelly",
    errGeneric: "Something went wrong. Try again.",
    demoTitle: "Demo accounts",
    hi: "Hi",
    logout: "Log out",
    offlineBadge: "offline",
    deleteAccount: "Delete account",
    deleteConfirm: "This deletes your account and data for good. Enter your password:",
    deleteForever: "Delete forever",
    cancel: "Cancel",
    errWrongPassword: "Wrong password",
  },
  ro: {
    taglineLogin: "Bine ai revenit. Lui Shelly i-a fost dor de tine (și de sticla ta de apă).",
    taglineSignup: "Fă-ți cont și adoptă-ți scoica de festival.",
    login: "Intră în cont",
    signup: "Cont nou",
    username: "Nume de utilizator",
    usernamePlaceholder: "ex. sunburnt_sam",
    displayName: "Nume afișat",
    optional: "(opțional)",
    displayNamePlaceholder: "Cum să-ți spună Shelly",
    password: "Parolă",
    ageCheck: "Am cel puțin 16 ani",
    createAccount: "Creează cont",
    busy: "O secundă…",
    offline: "Ești offline. Pentru autentificare ai nevoie de semnal; încearcă lângă wifi-ul de la main stage.",
    errNetwork: "Nu putem contacta serverul Shelly. Verifică semnalul și încearcă din nou.",
    errWrongCredentials: "Nume de utilizator sau parolă greșită",
    errTaken: "Numele de utilizator e deja luat",
    errTooMany: "Prea multe încercări. Așteaptă câteva minute și încearcă din nou.",
    errAge: "Trebuie să ai cel puțin 16 ani ca să folosești Shelly",
    errGeneric: "Ceva n-a mers. Încearcă din nou.",
    demoTitle: "Conturi demo",
    hi: "Salut",
    logout: "Ieși din cont",
    offlineBadge: "offline",
    deleteAccount: "Șterge contul",
    deleteConfirm: "Asta îți șterge definitiv contul și datele. Introdu parola:",
    deleteForever: "Șterge definitiv",
    cancel: "Anulează",
    errWrongPassword: "Parolă greșită",
  },
} as const;

export type Lang = keyof typeof strings;
export type StringKey = keyof (typeof strings)["en"];

const LANG_KEY = `${STORAGE_PREFIX}lang`;

function initialLang(): Lang {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === "en" || saved === "ro") return saved;
  return navigator.language?.toLowerCase().startsWith("ro") ? "ro" : "en";
}

// One shared language for every component, so switching it updates the whole app.
let currentLang: Lang = initialLang();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLang() {
  const lang = useSyncExternalStore(subscribe, () => currentLang);
  const setLang = useCallback((next: Lang) => {
    localStorage.setItem(LANG_KEY, next);
    currentLang = next;
    listeners.forEach((l) => l());
  }, []);
  const t = useCallback((key: StringKey) => strings[lang][key], [lang]);
  return { lang, setLang, t };
}

/** Turn any auth error into a translated, human message. */
export function authErrorKey(err: unknown): StringKey {
  if (err instanceof NetworkError) return "errNetwork";
  if (err instanceof ApiError) {
    if (err.status === 401) return "errWrongCredentials";
    if (err.status === 403) return "errWrongPassword";
    if (err.status === 409) return "errTaken";
    if (err.status === 429) return "errTooMany";
  }
  return "errGeneric";
}
