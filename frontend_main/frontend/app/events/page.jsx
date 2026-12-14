// app/events/page.jsx
"use client";

import { useEffect, useState } from "react";
import { events } from "@/services/mockData";
import { formatDate } from "@/lib/utils";
import { MapPin, Calendar, Clock } from "lucide-react";

function getCountdown(targetDate) {
  const diff = new Date(targetDate).getTime() - Date.now();
  if (diff <= 0) return null;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return { days, hours, minutes, seconds };
}

function EventCountdown({ date }) {
  const [countdown, setCountdown] = useState(() => getCountdown(date));

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown(getCountdown(date));
    }, 1000);
    return () => clearInterval(interval);
  }, [date]);

  if (!countdown) return null;

  return (
    <div className="mt-3 flex items-center gap-2 rounded-md bg-brand-blue/5 px-3 py-2 text-xs font-medium text-brand-blue dark:bg-brand-blue/10">
      <Clock size={14} />
      <span>
        {countdown.days}d {countdown.hours}h {countdown.minutes}m {countdown.seconds}s remaining
      </span>
    </div>
  );
}

export default function EventsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold">Events</h1>

      <div className="flex flex-col gap-4">
        {events.map((event) => (
          <div
            key={event.id}
            className="rounded-lg border border-neutral-200 p-4 transition-all hover:-translate-y-1 hover:border-brand-blue hover:shadow-md dark:border-neutral-800 dark:hover:border-brand-blue"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-medium">{event.title}</h2>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  event.status === "upcoming"
                    ? "bg-brand-blue/10 text-brand-blue"
                    : "bg-brand-red/10 text-brand-red"
                }`}
              >
                {event.status === "upcoming" ? "Upcoming" : "Running"}
              </span>
            </div>

            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
              {event.description}
            </p>

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="flex items-center gap-1.5">
                <Calendar size={14} />
                {formatDate(event.date)}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin size={14} />
                {event.location}
              </span>
            </div>

            {event.status === "upcoming" && <EventCountdown date={event.date} />}
          </div>
        ))}
      </div>
    </div>
  );
}