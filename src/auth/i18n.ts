import { useCallback, useSyncExternalStore } from "react";
import { ApiError, NetworkError, STORAGE_PREFIX } from "../api";

/** Small EN/RO dictionary for the app. Add new screens' strings to both languages. */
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
    // battery
    battery: "Battery",
    batteryLive: "Live:",
    batteryCharging: "⚡ Charging",
    batteryOnBattery: "🔋 On battery",
    batteryLogThisDevice: "Log This Device",
    batteryUnsupported:
      "Live battery isn't available in this browser (for example Firefox or iOS). You can still log readings by hand below.",
    batteryDevice: "Device",
    batteryDevicePlaceholder: "e.g. Pixel 9, Galaxy S24, Tablet",
    batteryLevel: "Level",
    batteryChargingLabel: "Charging ⚡",
    batteryNote: "Note (optional)",
    batteryNotePlaceholder: "e.g. After 2h call",
    batteryLogReading: "Log Reading",
    batteryDevices: "Devices",
    batteryUpdated: "Updated",
    batteryHistory: "Battery History",
    batteryAllDevices: "All devices",
    batteryFilter: "Filter by device",
    batteryEmpty: "No battery readings logged yet.",
    batteryDelete: "Delete reading for",
    batteryThisDevice: "This device",
    batteryAutoCaptured: "Auto-captured",
    // studio
    studioLink: "🐚 Open Shelly Mascot Studio →",
    // crews
    crewSetupTitle: "Find your crew",
    crewSetupText: "Shelly is raised by a whole crew. Start one and invite your friends, or join theirs.",
    createCrew: "Start a crew",
    crewName: "Crew name",
    crewNamePlaceholder: "e.g. Plaja Squad",
    create: "Create",
    joinCrew: "Join a crew",
    inviteCode: "Invite code",
    join: "Join",
    or: "or",
    navHome: "Home",
    navCrew: "My crew",
    members: "Members",
    owner: "owner",
    you: "you",
    inviteFriends: "Invite your friends",
    inviteHelp: "Send them this code. They enter it after signing up.",
    share: "Share invite",
    copy: "Copy",
    copied: "Copied!",
    expires: "Valid until",
    newCode: "New code",
    newCodeHelp: "Makes the old code stop working.",
    remove: "Remove",
    removeConfirm: "Tap again to remove",
    leave: "Leave crew",
    leaveConfirm: "Tap again to leave",
    crewFull: "Crew is full",
    shareText: "Join my crew on Shelly at Beach, Please! Code:",
    errCodeWrong: "That invite code is wrong or expired",
    errCrewFull: "That crew is full",
    errAlreadyInCrew: "You're already in a crew",
    errOwnerOnly: "Only the crew owner can do that",
    loadingCrew: "Finding your crew…",
    aloneTitle: "It's just you so far",
    aloneText: "Shelly needs a crew. Show this QR to your friends or send them the code.",
    scanHint: "Friends can scan this with their phone camera.",
    lastUpdated: "Last updated",
    offlineCrew: "You're offline. This is your crew as of the last update.",
    rename: "Rename",
    save: "Save",
    disband: "Disband crew",
    disbandConfirm: "Tap again: everyone will be removed",
    pendingInvite: "You opened an invite link, but you're already in",
    pendingInviteAction: "Leave your crew first if you want to switch.",
    dismiss: "OK",
    // settings & pfp
    settings: "Settings",
    profilePicture: "Profile picture",
    pfpStyle: "Style",
    randomizePfp: "Randomize",
    pfpSaved: "Profile picture saved!",
    close: "Close",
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
    // battery
    battery: "Baterie",
    batteryLive: "Live:",
    batteryCharging: "⚡ Se încarcă",
    batteryOnBattery: "🔋 Pe baterie",
    batteryLogThisDevice: "Salvează acest dispozitiv",
    batteryUnsupported:
      "Bateria live nu e disponibilă în acest browser (de exemplu Firefox sau iOS). Poți salva citirile manual mai jos.",
    batteryDevice: "Dispozitiv",
    batteryDevicePlaceholder: "ex. Pixel 9, Galaxy S24, Tabletă",
    batteryLevel: "Nivel",
    batteryChargingLabel: "Se încarcă ⚡",
    batteryNote: "Notă (opțional)",
    batteryNotePlaceholder: "ex. După 2h de apel",
    batteryLogReading: "Salvează citirea",
    batteryDevices: "Dispozitive",
    batteryUpdated: "Actualizat",
    batteryHistory: "Istoric baterie",
    batteryAllDevices: "Toate dispozitivele",
    batteryFilter: "Filtrează după dispozitiv",
    batteryEmpty: "Nu ai salvat nicio citire de baterie.",
    batteryDelete: "Șterge citirea pentru",
    batteryThisDevice: "Acest dispozitiv",
    batteryAutoCaptured: "Capturat automat",
    // studio
    studioLink: "🐚 Deschide studioul mascotei Shelly →",
    // crews
    crewSetupTitle: "Găsește-ți gașca",
    crewSetupText: "Pe Shelly o crește toată gașca. Fă o gașcă și invită-ți prietenii, sau intră în a lor.",
    createCrew: "Fă o gașcă",
    crewName: "Numele găștii",
    crewNamePlaceholder: "ex. Plaja Squad",
    create: "Creează",
    joinCrew: "Intră într-o gașcă",
    inviteCode: "Cod de invitație",
    join: "Intră",
    or: "sau",
    navHome: "Acasă",
    navCrew: "Gașca mea",
    members: "Membri",
    owner: "șef",
    you: "tu",
    inviteFriends: "Invită-ți prietenii",
    inviteHelp: "Trimite-le codul ăsta. Îl introduc după ce își fac cont.",
    share: "Trimite invitația",
    copy: "Copiază",
    copied: "Copiat!",
    expires: "Valabil până la",
    newCode: "Cod nou",
    newCodeHelp: "Codul vechi nu va mai merge.",
    remove: "Scoate",
    removeConfirm: "Apasă din nou",
    leave: "Ieși din gașcă",
    leaveConfirm: "Apasă din nou ca să ieși",
    crewFull: "Gașca e plină",
    shareText: "Intră în gașca mea pe Shelly la Beach, Please! Cod:",
    errCodeWrong: "Codul de invitație e greșit sau a expirat",
    errCrewFull: "Gașca e plină",
    errAlreadyInCrew: "Ești deja într-o gașcă",
    errOwnerOnly: "Doar șeful găștii poate face asta",
    loadingCrew: "Îți căutăm gașca…",
    aloneTitle: "Deocamdată ești doar tu",
    aloneText: "Shelly are nevoie de o gașcă. Arată-le prietenilor codul QR sau trimite-le codul.",
    scanHint: "Prietenii îl pot scana cu camera telefonului.",
    lastUpdated: "Actualizat la",
    offlineCrew: "Ești offline. Asta e gașca ta de la ultima actualizare.",
    rename: "Redenumește",
    save: "Salvează",
    disband: "Desființează gașca",
    disbandConfirm: "Apasă din nou: toți vor fi scoși",
    pendingInvite: "Ai deschis o invitație, dar ești deja în",
    pendingInviteAction: "Ieși întâi din gașca ta dacă vrei să schimbi.",
    dismiss: "OK",
    // settings & pfp
    settings: "Setări",
    profilePicture: "Poză de profil",
    pfpStyle: "Stil",
    randomizePfp: "Altă poză",
    pfpSaved: "Poza de profil a fost salvată!",
    close: "Închide",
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

/** Turn any crew error into a translated, human message. */
export function crewErrorKey(err: unknown): StringKey {
  if (err instanceof NetworkError) return "errNetwork";
  if (err instanceof ApiError) {
    if (err.status === 404) return "errCodeWrong";
    if (err.status === 403) return "errOwnerOnly";
    if (err.status === 409) return err.message.includes("full") ? "errCrewFull" : "errAlreadyInCrew";
    if (err.status === 429) return "errTooMany";
  }
  return "errGeneric";
}
