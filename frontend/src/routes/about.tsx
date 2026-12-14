import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About us — Mymensingh Student Association" },
      { name: "description", content: "Who we are, what we do and how the association is run." },
    ],
  }),
  component: About,
});

/** Plain text page, linked from the footer. Edit the text here. */
const SECTIONS = [
  {
    title: "Who we are",
    body: [
      "The Mymensingh Student Association brings together students, alumni and teachers who come from Mymensingh. It is a non-political, non-profit community run by its members.",
      "Many of us left home to study. The association is a place to meet people from the same district, help each other settle in, and stay in touch after graduation.",
    ],
  },
  {
    title: "What we do",
    body: [
      "We hold reunions, cultural programmes, sports days, welcome and farewell events, and seminars on study and careers.",
      "Seniors and alumni guide new students on admission, accommodation and jobs. When a member faces hardship, the association organises support where it can.",
    ],
  },
  {
    title: "How the association is run",
    body: [
      "An executive committee is formed for each session. It plans the year's activities, keeps accounts of every event, and reports to the members.",
      "Teachers serve as advisors to the committee. Membership is open to every student and graduate from Mymensingh district.",
    ],
  },
  {
    title: "Join us",
    body: [
      "Create an account to appear in the member directory, register for events and get notified about new events and committees. You decide which of your contact details other members can see.",
    ],
  },
];

function About() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <h1 className="text-2xl font-semibold sm:text-3xl">About us</h1>
      <p className="mt-2 text-muted-foreground">Mymensingh Student Association</p>

      <div className="mt-8 space-y-8">
        {SECTIONS.map((s) => (
          <section key={s.title}>
            <h2 className="text-lg font-semibold">{s.title}</h2>
            {s.body.map((p) => (
              <p key={p.slice(0, 24)} className="mt-2 leading-relaxed text-muted-foreground">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>

      <p className="mt-10 border-t pt-6 text-sm text-muted-foreground">
        Questions? Visit the{" "}
        <Link to="/contact" className="text-brand-blue hover:underline">
          contact page
        </Link>
        .
      </p>
    </div>
  );
}
