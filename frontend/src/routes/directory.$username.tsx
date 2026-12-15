import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Briefcase, Globe, GraduationCap, Link2, Lock, Mail, MapPin, Pencil, Phone } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { avatarFor, HOME_DISTRICT } from "@/lib/msa-data";
import { TagBadge } from "@/components/msa/tag-badge";
import { educationLine, TAG_LABEL, useMemberProfile } from "@/lib/people";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/directory/$username")({
  head: () => ({ meta: [{ title: "Member — Mymensingh Student Association" }] }),
  component: MemberPage,
});

/** A member's directory profile. Private fields arrive already removed by the server. */
function MemberPage() {
  const { username } = Route.useParams();
  const { user } = useAuth();
  const profile = useMemberProfile(username);

  if (profile.isPending) return <div className="mx-auto max-w-3xl px-4 sm:px-6"><div className="h-64 animate-pulse rounded-3xl border bg-card" /></div>;
  if (profile.isError) {
    const notFound = profile.error instanceof ApiError && profile.error.status === 404;
    return (
      <div className="mx-auto max-w-xl px-4 text-center sm:px-6">
        <h1 className="text-2xl font-bold">{notFound ? "Member not found" : "Couldn't load the profile"}</h1>
        <Button asChild variant="outline" className="mt-6 min-h-11 rounded-xl"><Link to="/directory">Back to the directory</Link></Button>
      </div>
    );
  }
  const p = profile.data;
  const contacts = [
    p.phone && { icon: <Phone className="size-4" />, name: "Phone", label: p.phone, href: `tel:${p.phone}` },
    p.email && { icon: <Mail className="size-4" />, name: "Email", label: p.email, href: `mailto:${p.email}` },
    (p.address || p.country) && {
      icon: <MapPin className="size-4" />,
      name: "Address",
      label: [p.address, p.country].filter(Boolean).join(", "),
    },
    p.facebookUrl && { icon: <Globe className="size-4" />, name: "Facebook", label: "Open profile", href: p.facebookUrl },
    p.linkedinUrl && { icon: <Link2 className="size-4" />, name: "LinkedIn", label: "Open profile", href: p.linkedinUrl },
  ].filter(Boolean) as { icon: ReactNode; name: string; label: string; href?: string }[];

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <Link to="/directory" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Directory
      </Link>
      <article className="mt-2 rounded-3xl border bg-card p-6 sm:p-8">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <img src={p.photoUrl ?? avatarFor(p.fullName)} alt="" className="size-28 shrink-0 rounded-3xl border bg-secondary object-cover" />
          <div className="min-w-0">
            {p.tag && <TagBadge>{TAG_LABEL[p.tag]}{p.advisorPost ? ` · ${p.advisorPost}` : ""}</TagBadge>}
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">{p.fullName}</h1>
            <p className="text-sm text-muted-foreground">{p.department}</p>
            <p className="text-sm text-muted-foreground">Session {p.session} · {p.upazila ? `${p.upazila}, ` : ""}{HOME_DISTRICT} district</p>
            {p.profession && <p className="mt-1 inline-flex items-center gap-1.5 text-sm"><Briefcase className="size-4 text-primary" /> {p.profession}</p>}
          </div>
          {p.isOwnProfile && (
            <Button asChild variant="outline" className="min-h-11 rounded-xl sm:ml-auto">
              <Link to="/profile"><Pencil className="size-4" /> Edit</Link>
            </Button>
          )}
        </div>

        {p.bio && <p className="mt-6 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{p.bio}</p>}

        {p.education.length > 0 && (
          <div className="mt-6 border-t pt-6">
            <h2 className="text-sm font-semibold">Education</h2>
            <ul className="mt-3 space-y-3">
              {p.education.map((e, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-brand-blue/10 text-brand-blue">
                    <GraduationCap className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium">{e.institution}</span>
                    <span className="block text-muted-foreground">{educationLine(e)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 border-t pt-6">
          <h2 className="text-sm font-semibold">Contact</h2>
          {contacts.length > 0 && (
            <dl className="mt-3 divide-y rounded-lg border">
              {contacts.map((c) => (
                <div key={c.name} className="flex items-start gap-3 px-4 py-3 text-sm">
                  <dt className="flex w-28 shrink-0 items-center gap-2 text-muted-foreground">
                    <span className="text-brand-blue">{c.icon}</span> {c.name}
                  </dt>
                  <dd className="min-w-0 break-words">
                    {c.href ? (
                      <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer nofollow" className="hover:underline">{c.label}</a>
                    ) : (
                      c.label
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {contacts.length === 0 && (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Lock className="size-4" /> {user ? "This member keeps their contact details private." : "Sign in to see contact details members share with members."}
            </p>
          )}
        </div>
      </article>
    </div>
  );
}
