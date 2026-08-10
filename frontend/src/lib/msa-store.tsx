import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { INITIAL_EVENTS, type MsaEvent } from "./msa-data";

export type Role = "member" | "gs" | "vp" | "pubsec";

export const ROLE_LABEL: Record<Role, string> = {
  member: "Standard Member",
  gs: "General Secretary",
  vp: "Vice President",
  pubsec: "Publication Secretary",
};

export type Notification = {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
};

type Ctx = {
  theme: "dark" | "light";
  toggleTheme: () => void;
  role: Role;
  setRole: (r: Role) => void;
  isLeader: boolean;
  events: MsaEvent[];
  addEvent: (e: Omit<MsaEvent, "id">) => void;
  rsvps: string[];
  toggleRsvp: (id: string) => void;
  notifications: Notification[];
  unread: number;
  pushNotification: (n: Omit<Notification, "id" | "time" | "read">) => void;
  markAllRead: () => void;
  signedIn: boolean;
  setSignedIn: (v: boolean) => void;
};

const MsaContext = createContext<Ctx | null>(null);

export function MsaProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [role, setRole] = useState<Role>("member");
  const [events, setEvents] = useState<MsaEvent[]>(INITIAL_EVENTS);
  const [rsvps, setRsvps] = useState<string[]>(["e-2"]);
  const [signedIn, setSignedIn] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([
    {
      id: "n-1",
      title: "Welcome to the association hub",
      body: "Complete your profile so members from your batch can find you.",
      time: "2d ago",
      read: true,
    },
  ]);

  useEffect(() => {
    const stored = localStorage.getItem("msa-theme");
    if (stored === "light" || stored === "dark") setTheme(stored);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("msa-theme", theme);
  }, [theme]);

  const pushNotification = useCallback((n: Omit<Notification, "id" | "time" | "read">) => {
    setNotifications((prev) => [
      { ...n, id: `n-${Date.now()}`, time: "just now", read: false },
      ...prev,
    ]);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      theme,
      toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
      role,
      setRole,
      isLeader: role !== "member",
      events,
      addEvent: (e) => setEvents((prev) => [{ ...e, id: `e-${Date.now()}` }, ...prev]),
      rsvps,
      toggleRsvp: (id) =>
        setRsvps((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id])),
      notifications,
      unread: notifications.filter((n) => !n.read).length,
      pushNotification,
      markAllRead: () => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))),
      signedIn,
      setSignedIn,
    }),
    [theme, role, events, rsvps, notifications, pushNotification, signedIn],
  );

  return <MsaContext.Provider value={value}>{children}</MsaContext.Provider>;
}

export function useMsa() {
  const ctx = useContext(MsaContext);
  if (!ctx) throw new Error("useMsa must be used inside MsaProvider");
  return ctx;
}