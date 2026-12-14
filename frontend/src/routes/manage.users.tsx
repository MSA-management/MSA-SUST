import { createFileRoute } from "@tanstack/react-router";
import { StaffPage } from "@/components/msa/staff-page";
import { UserList } from "@/components/msa/user-list";

export const Route = createFileRoute("/manage/users")({
  head: () => ({ meta: [{ title: "Members — Mymensingh Student Association" }] }),
  component: () => (
    <StaffPage title="Members" allow="staff" intro="Search member accounts. Admins suspend, restore, delete and tag members as advisors. Passwords are reset only from Password requests. Every action is audit-logged.">
      <UserList kind="members" />
    </StaffPage>
  ),
});
