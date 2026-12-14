import { useEffect } from "react";
import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/manage")({
  component: StaffOnly,
});

/** Every /manage page is for moderators and admins. The sidebar comes from StaffShell (__root). */
function StaffOnly() {
  const { user, isLoading, isModerator } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!isLoading && !isModerator) navigate({ to: user ? "/" : "/auth" });
  }, [isLoading, isModerator, user, navigate]);
  if (!user || !isModerator) return null;
  return <Outlet />;
}
