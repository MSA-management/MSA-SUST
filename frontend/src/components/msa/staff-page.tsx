import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

/**
 * Frame for pages inside the staff panel: title, intro, and a role check that sends others away.
 * The server checks the role again on every request; this only keeps the UI tidy.
 */
export function StaffPage({ title, intro, allow, children }: {
  title: string;
  intro?: string;
  allow: "staff" | "moderator" | "admin";
  children: ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const allowed =
    allow === "admin" ? user?.role === "admin" : allow === "moderator" ? user?.role === "moderator" : user?.role === "moderator" || user?.role === "admin";
  useEffect(() => {
    if (!isLoading && !allowed) navigate({ to: user ? "/manage" : "/auth" });
  }, [isLoading, allowed, user, navigate]);
  if (!allowed) return null;

  return (
    <div>
      <h1 className="text-2xl font-semibold">{title}</h1>
      {intro && <p className="mt-2 text-sm text-muted-foreground">{intro}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}
