// app/member/page.jsx
"use client";

import { useMemo, useState } from "react";
import {
  Search, X, User, Mail, Phone, MapPin, Home, Briefcase,
  Hash, GraduationCap, BookOpen,
} from "lucide-react";
import { members } from "@/services/mockData";

const roles = ["All", "student", "alumni", "teacher"];

const upazilas = [
  "All", "Bhaluka", "Dhobaura", "Fulbaria", "Gafargaon", "Gauripur",
  "Haluaghat", "Ishwarganj", "Muktagachha", "Mymensingh Sadar",
  "Nandail", "Phulpur", "Tarakanda", "Trishal",
];

const roleStyles = {
  student: "bg-brand-blue/10 text-brand-blue",
  alumni: "bg-brand-red/10 text-brand-red",
  teacher: "bg-neutral-500/10 text-neutral-600 dark:text-neutral-300",
};

export default function MemberPage() {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("All");
  const [role, setRole] = useState("All");
  const [upazila, setUpazila] = useState("All");
  const [selectedMember, setSelectedMember] = useState(null);

  const departments = useMemo(
    () => ["All", ...new Set(members.map((m) => m.department))],
    []
  );

  const filtered = useMemo(() => {
    return members.filter((m) => {
      const matchesQuery =
        m.name.toLowerCase().includes(query.toLowerCase()) ||
        m.institution.toLowerCase().includes(query.toLowerCase());
      const matchesDept = department === "All" || m.department === department;
      const matchesRole = role === "All" || m.roles.includes(role);
      const matchesUpazila = upazila === "All" || m.upazila === upazila;
      return matchesQuery && matchesDept && matchesRole && matchesUpazila;
    });
  }, [query, department, role, upazila]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold">Member Directory</h1>

      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <div className="relative flex-1 sm:min-w-[200px]">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="text"
            placeholder="Search by name or institution..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-md border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-blue dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>

        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-blue dark:border-neutral-700 dark:bg-neutral-900"
        >
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-blue dark:border-neutral-700 dark:bg-neutral-900"
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {r === "All" ? "All Roles" : r.charAt(0).toUpperCase() + r.slice(1)}
            </option>
          ))}
        </select>

        <select
          value={upazila}
          onChange={(e) => setUpazila(e.target.value)}
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-blue dark:border-neutral-700 dark:bg-neutral-900"
        >
          {upazilas.map((u) => (
            <option key={u} value={u}>{u === "All" ? "All Upazilas" : u}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          No members match your search.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMember(m)}
              className="group flex flex-col items-start rounded-lg border border-neutral-200 p-4 text-left transition-all hover:-translate-y-1 hover:border-brand-blue hover:shadow-md dark:border-neutral-800 dark:hover:border-brand-blue"
            >
              <div className="flex w-full items-start gap-3">
                {m.image ? (
                  <img
                    src={m.image}
                    alt={m.name}
                    className="h-12 w-12 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-400 dark:bg-neutral-800">
                    <User size={20} />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="truncate font-medium">{m.name}</h2>
                    <div className="flex shrink-0 gap-1">
                      {m.roles.map((r) => (
                        <span
                          key={r}
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${roleStyles[r]}`}
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="mt-1 truncate text-sm text-neutral-500 dark:text-neutral-400">
                    {m.department}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex w-full flex-col gap-1 text-xs text-neutral-500 dark:text-neutral-400">
                <span>Batch {m.batch} &middot; {m.upazila}</span>
                <span className="truncate">{m.presentAddress}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => setSelectedMember(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-950 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between">
              <div className="flex items-center gap-3">
                {selectedMember.image ? (
                  <img
                    src={selectedMember.image}
                    alt={selectedMember.name}
                    className="h-14 w-14 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100 text-neutral-400 dark:bg-neutral-800">
                    <User size={24} />
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-semibold">{selectedMember.name}</h2>
                  <div className="mt-1 flex gap-1">
                    {selectedMember.roles.map((r) => (
                      <span
                        key={r}
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${roleStyles[r]}`}
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label="Close"
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
              >
                <X size={20} />
              </button>
            </div>

            {/* Alumni + Teaching summary boxes, shown only when data exists */}
            {(selectedMember.alumniInfo || selectedMember.teachingInfo) && (
              <div className="mb-5 flex flex-col gap-3">
                {selectedMember.alumniInfo && (
                  <div className="rounded-md border border-brand-red/20 bg-brand-red/5 p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-brand-red">
                      <GraduationCap size={14} />
                      Alumni Record
                    </div>
                    <p className="text-sm text-neutral-700 dark:text-neutral-200">
                      {selectedMember.alumniInfo.department}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {selectedMember.alumniInfo.institution} &middot; Batch {selectedMember.alumniInfo.batch}
                    </p>
                  </div>
                )}

                {selectedMember.teachingInfo && (
                  <div className="rounded-md border border-neutral-300/60 bg-neutral-500/5 p-3 dark:border-neutral-700">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                      <BookOpen size={14} />
                      Current Teaching Position
                    </div>
                    <p className="text-sm text-neutral-700 dark:text-neutral-200">
                      {selectedMember.teachingInfo.position}, {selectedMember.teachingInfo.department}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {selectedMember.teachingInfo.institution}
                    </p>
                  </div>
                )}
              </div>
            )}

            <dl className="flex flex-col gap-3 text-sm">
              <DetailRow icon={GraduationCap} label="Department" value={selectedMember.department} />
              <DetailRow icon={Hash} label="Registration Number" value={selectedMember.registrationNumber} />
              <DetailRow icon={Phone} label="Phone" value={selectedMember.phone} />
              <DetailRow icon={Mail} label="Email" value={selectedMember.email} />
              <DetailRow icon={MapPin} label="Upazila" value={selectedMember.upazila} />
              <DetailRow icon={MapPin} label="Present Address" value={selectedMember.presentAddress} />
              <DetailRow icon={Home} label="Permanent Address" value={selectedMember.permanentAddress} />
              <DetailRow icon={Briefcase} label="Profession" value={selectedMember.profession} />
            </dl>

            {selectedMember.bio && (
              <div className="mt-4 border-t border-neutral-100 pt-4 dark:border-neutral-900">
                <p className="mb-1 text-xs text-neutral-500 dark:text-neutral-400">Biography</p>
                <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-200">
                  {selectedMember.bio}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DetailRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 border-t border-neutral-100 pt-3 first:border-t-0 first:pt-0 dark:border-neutral-900">
      <Icon size={16} className="mt-0.5 shrink-0 text-neutral-400" />
      <div className="min-w-0">
        <dt className="text-xs text-neutral-500 dark:text-neutral-400">{label}</dt>
        <dd className="mt-0.5 break-words text-neutral-700 dark:text-neutral-200">{value}</dd>
      </div>
    </div>
  );
}