import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { useAuth } from "./auth";

export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "msa-theme";
const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

function readStored(): ThemePreference {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {
    // storage blocked: use the default
  }
  return "light"; // light until the visitor picks Dark or System
}

function store(pref: ThemePreference) {
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // ignore: the choice still applies for this visit
  }
}

type ThemeCtx = {
  /** What the member chose. */
  preference: ThemePreference;
  /** What is actually shown ("system" resolved). */
  resolved: "light" | "dark";
  setPreference: (pref: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeCtx | null>(null);

/**
 * Light, Dark or System theme. Visitors' choice lives in this browser; a signed-in member's
 * choice is also saved on their account, so it follows them to other devices.
 * index.html applies the stored theme before React loads, so the page doesn't flash.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user, updateProfile } = useAuth();
  const [preference, setPref] = useState<ThemePreference>(readStored);
  const [systemDark, setSystemDark] = useState(() => darkQuery().matches);
  const resolved = preference === "system" ? (systemDark ? "dark" : "light") : preference;

  // Follow the operating system setting while on "system".
  useEffect(() => {
    const query = darkQuery();
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolved === "dark");
  }, [resolved]);

  // When a member signs in, their saved account theme wins (once per sign-in).
  const syncedUserId = useRef<number | null>(null);
  useEffect(() => {
    if (!user) {
      syncedUserId.current = null;
      return;
    }
    if (syncedUserId.current === user.id) return;
    syncedUserId.current = user.id;
    setPref(user.theme);
    store(user.theme);
  }, [user]);

  const setPreference = useCallback(
    (pref: ThemePreference) => {
      setPref(pref);
      store(pref);
      if (user && user.theme !== pref) {
        updateProfile({ theme: pref }).catch(() =>
          toast.error("Theme changed here, but couldn't be saved to your account."),
        );
      }
    },
    [user, updateProfile],
  );

  return (
    <ThemeContext.Provider value={{ preference, resolved, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
