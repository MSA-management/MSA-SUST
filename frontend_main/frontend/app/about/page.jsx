// app/about/page.jsx
export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold">About Us</h1>

      <div className="rounded-lg border border-neutral-200 p-6 transition-all hover:-translate-y-1 hover:border-brand-blue hover:shadow-md dark:border-neutral-800 dark:hover:border-brand-blue sm:p-8">
        <div className="flex flex-col gap-4 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          <p>
            The Mymensingh Student Association brings together students from
            Mymensingh who are studying at institutions across the country. We
            exist to help members stay connected, support one another
            academically and professionally, and give back to our home
            district.
          </p>
          <p>
            Since our founding, the association has organized reunions,
            mentorship programs, and scholarship drives for members from
            underprivileged backgrounds. Membership is open to any student who
            traces their roots to Mymensingh district.
          </p>
          <p>
            For questions about membership, events, or partnerships, reach out
            using the contact details in the footer.
          </p>
        </div>
      </div>
    </div>
  );
}