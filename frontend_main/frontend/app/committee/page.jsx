// app/committee/page.jsx
"use client";

import { useState } from "react";
import { X, User, Mail, Phone, MapPin, Home, Briefcase, Hash, GraduationCap, Award } from "lucide-react";
import { committee } from "@/services/mockData";

export default function CommitteePage() {
  const [selectedMember, setSelectedMember] = useState(null);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold">Running Committee</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {committee.map((member) => (
          <button
            key={member.id}
            type="button"
            onClick={() => setSelectedMember(member)}
            className="group flex flex-col items-start rounded-lg border border-neutral-200 p-4 text-left transition-all hover:-translate-y-1 hover:border-brand-blue hover:shadow-md dark:border-neutral-800 dark:hover:border-brand-blue"
          >
            <div className="flex w-full items-start gap-3">
              {member.image ? (
                <img
                  src={member.image}
                  alt={member.name}
                  className="h-12 w-12 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-400 dark:bg-neutral-800">
                  <User size={20} />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h2 className="truncate font-medium">{member.name}</h2>
                <span className="mt-1 inline-block rounded-full bg-brand-blue/10 px-2 py-0.5 text-[11px] font-medium text-brand-blue">
                  {member.committeeRole}
                </span>
              </div>
            </div>

            <div className="mt-3 flex w-full flex-col gap-1 text-xs text-neutral-500 dark:text-neutral-400">
              <span>{member.department}</span>
              <span className="truncate">{member.presentAddress}</span>
            </div>
          </button>
        ))}
      </div>

      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => setSelectedMember(null)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-950 sm:p-8"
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
                  <span className="mt-1 inline-block rounded-full bg-brand-blue/10 px-2 py-0.5 text-[11px] font-medium text-brand-blue">
                    {selectedMember.committeeRole}
                  </span>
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

            <dl className="flex flex-col gap-3 text-sm">
              <DetailRow icon={Award} label="Term" value={selectedMember.term} />
              <DetailRow icon={GraduationCap} label="Department" value={selectedMember.department} />
              <DetailRow icon={Hash} label="Registration Number" value={selectedMember.registrationNumber} />
              <DetailRow icon={Phone} label="Phone" value={selectedMember.phone} />
              <DetailRow icon={Mail} label="Email" value={selectedMember.email} />
              <DetailRow icon={MapPin} label="Present Address" value={selectedMember.presentAddress} />
              <DetailRow icon={Home} label="Permanent Address" value={selectedMember.permanentAddress} />
              <DetailRow icon={Briefcase} label="Profession" value={selectedMember.profession} />
            </dl>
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