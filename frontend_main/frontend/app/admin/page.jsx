// app/admin/page.jsx
"use client";

import { useState } from "react";
import {
  Users,
  CalendarDays,
  ShieldCheck,
  LayoutDashboard,
  PlusCircle,
  UserPlus,
  Award,
  ImagePlus,
  X,
  ChevronLeft,
  Link as LinkIcon,
  Plus,
  Trash2,
  Percent,
} from "lucide-react";
import {
  members,
  committee,
  events,
  registrations,
  budgetItems,
} from "@/services/mockData";
import BatchAutocomplete from "@/components/BatchAutocomplete";

const MAX_IMAGE_SIZE_BYTES = 100 * 1024; // 100KB

const departments = [
  {
    group: "School of Applied Sciences & Technology",
    options: [
      "Architecture (ARC)",
      "Chemical Engineering & Polymer Science (CEP)",
      "Civil & Environmental Engineering (CEE)",
      "Computer Science & Engineering (CSE)",
      "Electrical & Electronic Engineering (EEE)",
      "Food Engineering & Tea Technology (FET)",
      "Industrial & Production Engineering (IPE)",
      "Mechanical Engineering (MEE)",
      "Petroleum and Mining Engineering (PME)",
      "Software Engineering (SWE)",
    ],
  },
  {
    group: "School of Physical Sciences",
    options: [
      "Chemistry (CHE)",
      "Geography and Environment (GEE)",
      "Mathematics (MAT)",
      "Oceanography (OCG)",
      "Physics (PHY)",
      "Statistics (STA)",
    ],
  },
  {
    group: "School of Social Sciences",
    options: [
      "Anthropology (ANP)",
      "Bangla (BNG)",
      "Economics (ECO)",
      "English (ENG)",
      "Political Studies (PSS)",
      "Public Administration (PAD)",
      "Social Work (SCW)",
      "Sociology (SOC)",
    ],
  },
  {
    group: "School of Life Sciences",
    options: [
      "Biochemistry and Molecular Biology (BMB)",
      "Genetic Engineering and Biotechnology (GEB)",
    ],
  },
  {
    group: "School of Management & Business Administration",
    options: ["Business Administration (BAN)"],
  },
];

const upazilas = [
  "Bhaluka",
  "Dhobaura",
  "Fulbaria",
  "Gafargaon",
  "Gauripur",
  "Haluaghat",
  "Ishwarganj",
  "Muktagachha",
  "Mymensingh Sadar",
  "Nandail",
  "Phulpur",
  "Tarakanda",
  "Trishal",
];

const committeeRoles = [
  "President",
  "Vice President",
  "General Secretary",
  "Joint Secretary",
  "Treasurer",
  "Organizing Secretary",
  "Publicity Secretary",
  "Office Secretary",
  "Executive Member",
];

const tabs = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "event", label: "Create Event", icon: PlusCircle },
  { id: "member", label: "Add Member", icon: UserPlus },
  { id: "committee", label: "Add Committee", icon: Award },
  { id: "activities", label: "Activities", icon: CalendarDays },
];

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold">Admin Panel</h1>

      <div className="mb-8 flex flex-wrap gap-2 border-b border-neutral-200 pb-3 dark:border-neutral-800">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${
              activeTab === id
                ? "bg-brand-blue text-white"
                : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && <OverviewTab />}
      {activeTab === "event" && <CreateEventForm />}
      {activeTab === "member" && <AddMemberForm />}
      {activeTab === "committee" && <AddCommitteeForm />}
      {activeTab === "activities" && <ActivitiesTab />}
    </div>
  );
}

/* ---------------- Overview ---------------- */

function OverviewTab() {
  const stats = [
    { label: "Total Members", value: members.length, icon: Users },
    { label: "Committee Members", value: committee.length, icon: ShieldCheck },
    { label: "Total Events", value: events.length, icon: CalendarDays },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {stats.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          className="flex items-center gap-4 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-blue/10 text-brand-blue">
            <Icon size={18} />
          </div>
          <div>
            <p className="text-xl font-semibold">{value}</p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {label}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Shared field components ---------------- */

function Field({ label, children, hint }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">
        {label}{" "}
        {hint && <span className="font-normal text-neutral-400">{hint}</span>}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-blue dark:border-neutral-700 dark:bg-neutral-900";

function ImageUploadField({
  image,
  imagePreview,
  imageError,
  onChange,
  onRemove,
  inputId = "admin-image-upload",
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">
        Profile Image{" "}
        <span className="font-normal text-neutral-400">
          (optional, max 100KB)
        </span>
      </label>

      {imagePreview ? (
        <div className="flex items-center gap-3">
          <img
            src={imagePreview}
            alt="Selected preview"
            className="h-16 w-16 rounded-full object-cover"
          />
          <div className="flex flex-col gap-1">
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {image?.name} ({(image.size / 1024).toFixed(0)}KB)
            </span>
            <button
              type="button"
              onClick={onRemove}
              className="flex w-fit items-center gap-1 text-xs font-medium text-brand-red hover:underline"
            >
              <X size={12} />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-neutral-300 px-3 py-4 text-sm text-neutral-500 hover:border-brand-blue hover:text-brand-blue dark:border-neutral-700 dark:text-neutral-400"
        >
          <ImagePlus size={16} />
          Click to upload an image
        </label>
      )}

      <input
        id={inputId}
        type="file"
        accept="image/*"
        onChange={onChange}
        className="hidden"
      />

      {imageError && (
        <p className="mt-1.5 text-xs text-brand-red">{imageError}</p>
      )}
    </div>
  );
}

function useImageUpload() {
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageError, setImageError] = useState("");

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setImageError(
        `That image is ${(file.size / 1024).toFixed(0)}KB. Please choose one under 100KB.`,
      );
      setImage(null);
      setImagePreview(null);
      e.target.value = "";
      return;
    }

    setImageError("");
    setImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
    setImageError("");
  };

  return { image, imagePreview, imageError, handleImageChange, removeImage };
}

function DepartmentSelect({ value, onChange }) {
  return (
    <select
      id="department"
      name="department"
      required
      value={value}
      onChange={onChange}
      className={inputClass}
    >
      <option value="" disabled>
        Select department
      </option>
      {departments.map(({ group, options }) => (
        <optgroup key={group} label={group}>
          {options.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function UpazilaSelect({ value, onChange }) {
  return (
    <select
      id="upazila"
      name="upazila"
      required
      value={value}
      onChange={onChange}
      className={inputClass}
    >
      <option value="" disabled>
        Select upazila
      </option>
      {upazilas.map((u) => (
        <option key={u} value={u}>
          {u}
        </option>
      ))}
    </select>
  );
}

function FormCard({ title, description, children }) {
  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">{title}</h2>
      <p className="mb-6 text-sm text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
      <div className="rounded-lg border border-neutral-200 p-6 transition-all hover:-translate-y-1 hover:border-brand-blue hover:shadow-md dark:border-neutral-800 dark:hover:border-brand-blue sm:p-8">
        {children}
      </div>
    </div>
  );
}

/* ---------------- Create Event ---------------- */

function CreateEventForm() {
  const [form, setForm] = useState({
    title: "",
    description: "",
    date: "",
    location: "",
  });
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    // Wire this up to your backend/API route.
    console.log("New event:", form);
    setSubmitted(true);
    setForm({ title: "", description: "", date: "", location: "" });
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <FormCard
      title="Create Event"
      description="Add a new upcoming or running event for members to see on the Events page."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Event Title">
          <input
            name="title"
            type="text"
            required
            value={form.title}
            onChange={handleChange}
            className={inputClass}
          />
        </Field>

        <Field label="Description">
          <textarea
            name="description"
            rows={3}
            required
            value={form.description}
            onChange={handleChange}
            className={`${inputClass} resize-none`}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Date">
            <input
              name="date"
              type="date"
              required
              value={form.date}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <Field label="Location">
            <input
              name="location"
              type="text"
              required
              value={form.location}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>
        </div>

        <button
          type="submit"
          className="mt-2 rounded-md bg-brand-blue px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Publish Event
        </button>

        {submitted && (
          <p className="text-sm font-medium text-brand-blue">
            Event created successfully.
          </p>
        )}
      </form>
    </FormCard>
  );
}

/* ---------------- Add Member (Student / Alumni / Teacher) ---------------- */

function AddMemberForm() {
  const [form, setForm] = useState({
    name: "",
    registrationNumber: "",
    department: "",
    batch: "",
    phone: "",
    email: "",
    profession: "",
    role: "student",
    upazila: "",
    presentAddress: "",
    permanentAddress: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const { image, imagePreview, imageError, handleImageChange, removeImage } =
    useImageUpload();

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    // Wire this up to your backend/API route.
    console.log("New member:", { ...form, image });
    setSubmitted(true);
    setForm({
      name: "",
      registrationNumber: "",
      department: "",
      batch: "",
      phone: "",
      email: "",
      profession: "",
      role: "student",
      upazila: "",
      presentAddress: "",
      permanentAddress: "",
    });
    removeImage();
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <FormCard
      title="Add Member"
      description="Add a student, alumni, or teacher directly to the directory."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Full Name">
          <input
            id="name"
            name="name"
            type="text"
            required
            value={form.name}
            onChange={handleChange}
            className={inputClass}
          />
        </Field>

        <Field label="Registration Number">
          <input
            id="registrationNumber"
            name="registrationNumber"
            type="text"
            required
            value={form.registrationNumber}
            onChange={handleChange}
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Department">
            <DepartmentSelect value={form.department} onChange={handleChange} />
          </Field>

          <Field label="Batch">
            <BatchAutocomplete
              value={form.batch}
              onChange={handleChange}
              name="batch"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Phone Number">
            <input
              id="phone"
              name="phone"
              type="tel"
              required
              value={form.phone}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <Field label="Email">
            <input
              id="email"
              name="email"
              type="email"
              required
              value={form.email}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Profession">
          <input
            id="profession"
            name="profession"
            type="text"
            required
            value={form.profession}
            onChange={handleChange}
            className={inputClass}
          />
        </Field>

        <Field label="Role">
          <select
            id="role"
            name="role"
            required
            value={form.role}
            onChange={handleChange}
            className={inputClass}
          >
            <option value="student">Student</option>
            <option value="alumni">Alumni</option>
            <option value="teacher">Teacher</option>
          </select>
        </Field>

        <Field label="Upazila">
          <UpazilaSelect value={form.upazila} onChange={handleChange} />
        </Field>

        <Field label="Present Address">
          <textarea
            id="presentAddress"
            name="presentAddress"
            rows={2}
            required
            value={form.presentAddress}
            onChange={handleChange}
            className={`${inputClass} resize-none`}
          />
        </Field>

        <Field label="Permanent Address">
          <textarea
            id="permanentAddress"
            name="permanentAddress"
            rows={2}
            required
            value={form.permanentAddress}
            onChange={handleChange}
            className={`${inputClass} resize-none`}
          />
        </Field>

        <ImageUploadField
          image={image}
          imagePreview={imagePreview}
          imageError={imageError}
          onChange={handleImageChange}
          onRemove={removeImage}
          inputId="member-image"
        />

        <button
          type="submit"
          className="mt-2 rounded-md bg-brand-blue px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Add Member
        </button>

        {submitted && (
          <p className="text-sm font-medium text-brand-blue">
            Member added successfully.
          </p>
        )}
      </form>
    </FormCard>
  );
}

/* ---------------- Add Committee ---------------- */

function AddCommitteeForm() {
  const [form, setForm] = useState({
    name: "",
    registrationNumber: "",
    department: "",
    batch: "",
    phone: "",
    email: "",
    profession: "",
    committeeRole: "",
    term: "",
    upazila: "",
    presentAddress: "",
    permanentAddress: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const { image, imagePreview, imageError, handleImageChange, removeImage } =
    useImageUpload();

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    // Wire this up to your backend/API route.
    console.log("New committee member:", { ...form, image });
    setSubmitted(true);
    setForm({
      name: "",
      registrationNumber: "",
      department: "",
      batch: "",
      phone: "",
      email: "",
      profession: "",
      committeeRole: "",
      term: "",
      upazila: "",
      presentAddress: "",
      permanentAddress: "",
    });
    removeImage();
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <FormCard
      title="Add Committee Member"
      description="Add a member to the running (or a past) committee, along with their role and term."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Full Name">
          <input
            id="committee-name"
            name="name"
            type="text"
            required
            value={form.name}
            onChange={handleChange}
            className={inputClass}
          />
        </Field>

        <Field label="Registration Number">
          <input
            id="committee-registrationNumber"
            name="registrationNumber"
            type="text"
            required
            value={form.registrationNumber}
            onChange={handleChange}
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Department">
            <DepartmentSelect value={form.department} onChange={handleChange} />
          </Field>

          <Field label="Batch">
            <BatchAutocomplete
              value={form.batch}
              onChange={handleChange}
              name="batch"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Phone Number">
            <input
              id="committee-phone"
              name="phone"
              type="tel"
              required
              value={form.phone}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <Field label="Email">
            <input
              id="committee-email"
              name="email"
              type="email"
              required
              value={form.email}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Profession">
          <input
            id="committee-profession"
            name="profession"
            type="text"
            required
            value={form.profession}
            onChange={handleChange}
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Committee Role">
            <select
              id="committeeRole"
              name="committeeRole"
              required
              value={form.committeeRole}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="" disabled>
                Select role
              </option>
              {committeeRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Term" hint="e.g. 2025 – 2026">
            <input
              id="term"
              name="term"
              type="text"
              required
              value={form.term}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Upazila">
          <UpazilaSelect value={form.upazila} onChange={handleChange} />
        </Field>

        <Field label="Present Address">
          <textarea
            id="committee-presentAddress"
            name="presentAddress"
            rows={2}
            required
            value={form.presentAddress}
            onChange={handleChange}
            className={`${inputClass} resize-none`}
          />
        </Field>

        <Field label="Permanent Address">
          <textarea
            id="committee-permanentAddress"
            name="permanentAddress"
            rows={2}
            required
            value={form.permanentAddress}
            onChange={handleChange}
            className={`${inputClass} resize-none`}
          />
        </Field>

        <ImageUploadField
          image={image}
          imagePreview={imagePreview}
          imageError={imageError}
          onChange={handleImageChange}
          onRemove={removeImage}
          inputId="committee-image"
        />

        <button
          type="submit"
          className="mt-2 rounded-md bg-brand-blue px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Add to Committee
        </button>

        {submitted && (
          <p className="text-sm font-medium text-brand-blue">
            Committee member added successfully.
          </p>
        )}
      </form>
    </FormCard>
  );
}
/* ---------------- Activities ---------------- */

const attendanceStatuses = ["registered", "attended", "absent"];

const attendanceStyles = {
  registered: "bg-brand-blue/10 text-brand-blue",
  attended: "bg-green-500/10 text-green-600 dark:text-green-400",
  absent: "bg-brand-red/10 text-brand-red",
};

function ActivitiesTab() {
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [regList, setRegList] = useState(registrations);
  const [recapLinks, setRecapLinks] = useState({});
  const [budget, setBudget] = useState(budgetItems);
  const [newBudgetItem, setNewBudgetItem] = useState({
    type: "expense",
    category: "",
    amount: "",
  });

  const totalEvents = events.length;
  const upcomingEvents = events.filter((e) => e.status === "upcoming").length;
  const totalRegistrations = regList.length;
  const totalCapacity = events.reduce((sum, e) => sum + (e.capacity || 0), 0);
  const capacityUsage =
    totalCapacity > 0
      ? Math.round((totalRegistrations / totalCapacity) * 100)
      : 0;

  const updateAttendance = (regId, status) => {
    setRegList((prev) =>
      prev.map((r) => (r.id === regId ? { ...r, status } : r)),
    );
  };

  const addBudgetItem = (eventId) => {
    if (!newBudgetItem.category || !newBudgetItem.amount) return;
    setBudget((prev) => [
      ...prev,
      {
        id: Date.now(),
        eventId,
        type: newBudgetItem.type,
        category: newBudgetItem.category,
        amount: Number(newBudgetItem.amount),
      },
    ]);
    setNewBudgetItem({ type: "expense", category: "", amount: "" });
  };

  const removeBudgetItem = (id) => {
    setBudget((prev) => prev.filter((b) => b.id !== id));
  };

  if (selectedEventId) {
    const event = events.find((e) => e.id === selectedEventId);
    const eventRegs = regList.filter((r) => r.eventId === selectedEventId);
    const eventBudget = budget.filter((b) => b.eventId === selectedEventId);
    const income = eventBudget
      .filter((b) => b.type === "income")
      .reduce((s, b) => s + b.amount, 0);
    const expense = eventBudget
      .filter((b) => b.type === "expense")
      .reduce((s, b) => s + b.amount, 0);
    const netCost = expense - income;

    return (
      <div>
        <button
          type="button"
          onClick={() => setSelectedEventId(null)}
          className="mb-4 flex items-center gap-1 text-sm font-medium text-neutral-500 hover:text-brand-blue dark:text-neutral-400"
        >
          <ChevronLeft size={16} />
          Back to Activities
        </button>

        <div className="rounded-lg border border-neutral-200 p-6 dark:border-neutral-800 sm:p-8">
          <h2 className="text-lg font-semibold">{event.title}</h2>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {event.date} &middot; {event.location} &middot; {eventRegs.length}/
            {event.capacity || "—"} filled
          </p>

          <div className="mt-6">
            <h3 className="mb-3 text-sm font-medium">Attendee Roster</h3>
            {eventRegs.length === 0 ? (
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                No registrations yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
                      <th className="px-3 py-2 font-medium">Name</th>
                      <th className="px-3 py-2 font-medium">Email</th>
                      <th className="px-3 py-2 font-medium">Batch</th>
                      <th className="px-3 py-2 font-medium">Registered</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventRegs.map((r) => (
                      <tr
                        key={r.id}
                        className="border-t border-neutral-100 dark:border-neutral-900"
                      >
                        <td className="px-3 py-2 font-medium">{r.name}</td>
                        <td className="px-3 py-2 text-neutral-500 dark:text-neutral-400">
                          {r.email}
                        </td>
                        <td className="px-3 py-2 text-neutral-500 dark:text-neutral-400">
                          {r.batch}
                        </td>
                        <td className="px-3 py-2 text-neutral-500 dark:text-neutral-400">
                          {r.registeredAt}
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={r.status}
                            onChange={(e) =>
                              updateAttendance(r.id, e.target.value)
                            }
                            className={`rounded-full border-0 px-2 py-1 text-xs font-medium capitalize outline-none ${attendanceStyles[r.status]}`}
                          >
                            {attendanceStatuses.map((s) => (
                              <option
                                key={s}
                                value={s}
                                className="bg-white text-neutral-900 dark:bg-neutral-900 dark:text-white"
                              >
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-6">
            <h3 className="mb-2 text-sm font-medium">Post-Event Recap Link</h3>
            <div className="flex items-center gap-2">
              <LinkIcon size={16} className="shrink-0 text-neutral-400" />
              <input
                type="url"
                placeholder="https://drive.google.com/... or photo album link"
                value={recapLinks[selectedEventId] || ""}
                onChange={(e) =>
                  setRecapLinks({
                    ...recapLinks,
                    [selectedEventId]: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-6 border-t border-neutral-100 pt-6 dark:border-neutral-900">
            <h3 className="mb-3 text-sm font-medium">Budget & Sponsorship</h3>

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Total Income
                </p>
                <p className="text-lg font-semibold text-green-600 dark:text-green-400">
                  ৳{income.toLocaleString()}
                </p>
              </div>
              <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Total Expense
                </p>
                <p className="text-lg font-semibold text-brand-red">
                  ৳{expense.toLocaleString()}
                </p>
              </div>
              <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Net Cost
                </p>
                <p
                  className={`text-lg font-semibold ${netCost >= 0 ? "text-brand-red" : "text-green-600 dark:text-green-400"}`}
                >
                  ৳{Math.abs(netCost).toLocaleString()}{" "}
                  {netCost >= 0 ? "(deficit)" : "(surplus)"}
                </p>
              </div>
            </div>

            {eventBudget.length > 0 && (
              <div className="mb-4 flex flex-col gap-2">
                {eventBudget.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-md border border-neutral-200 px-3 py-2 text-sm dark:border-neutral-800"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                          b.type === "income"
                            ? "bg-green-500/10 text-green-600 dark:text-green-400"
                            : "bg-brand-red/10 text-brand-red"
                        }`}
                      >
                        {b.type}
                      </span>
                      {b.category}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="font-medium">
                        ৳{b.amount.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeBudgetItem(b.id)}
                        className="text-neutral-400 hover:text-brand-red"
                        aria-label="Remove"
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                value={newBudgetItem.type}
                onChange={(e) =>
                  setNewBudgetItem({ ...newBudgetItem, type: e.target.value })
                }
                className={`${inputClass} sm:w-32`}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <input
                type="text"
                placeholder="Category (e.g. Venue, Sponsor)"
                value={newBudgetItem.category}
                onChange={(e) =>
                  setNewBudgetItem({
                    ...newBudgetItem,
                    category: e.target.value,
                  })
                }
                className={inputClass}
              />
              <input
                type="number"
                placeholder="Amount"
                value={newBudgetItem.amount}
                onChange={(e) =>
                  setNewBudgetItem({ ...newBudgetItem, amount: e.target.value })
                }
                className={`${inputClass} sm:w-32`}
              />
              <button
                type="button"
                onClick={() => addBudgetItem(selectedEventId)}
                className="flex shrink-0 items-center justify-center gap-1 rounded-md bg-brand-blue px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                <Plus size={14} />
                Add
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalIncome = budget
    .filter((b) => b.type === "income")
    .reduce((s, b) => s + b.amount, 0);
  const totalExpense = budget
    .filter((b) => b.type === "expense")
    .reduce((s, b) => s + b.amount, 0);

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Activities</h2>
      <p className="mb-6 text-sm text-neutral-500 dark:text-neutral-400">
        Manage events, attendance, recap links, and budgets.
      </p>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon={CalendarDays}
          label="Total Events"
          value={totalEvents}
        />
        <MetricCard
          icon={PlusCircle}
          label="Upcoming Events"
          value={upcomingEvents}
        />
        <MetricCard
          icon={Users}
          label="Total Registrations"
          value={totalRegistrations}
        />
        <MetricCard
          icon={Percent}
          label="Capacity Usage"
          value={`${capacityUsage}%`}
        />
      </div>

      <div className="mb-8 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
        <h3 className="mb-3 text-sm font-medium">
          Financial Report — Academic Year
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Total Allocated (Income)
            </p>
            <p className="text-lg font-semibold text-green-600 dark:text-green-400">
              ৳{totalIncome.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Total Spent (Expense)
            </p>
            <p className="text-lg font-semibold text-brand-red">
              ৳{totalExpense.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Balance
            </p>
            <p className="text-lg font-semibold">
              ৳{(totalIncome - totalExpense).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {events.map((event) => {
          const count = regList.filter((r) => r.eventId === event.id).length;
          return (
            <button
              key={event.id}
              type="button"
              onClick={() => setSelectedEventId(event.id)}
              className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 p-4 text-left transition-all hover:-translate-y-1 hover:border-brand-blue hover:shadow-md dark:border-neutral-800 dark:hover:border-brand-blue"
            >
              <div>
                <h3 className="font-medium">{event.title}</h3>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {event.date} &middot; {event.location}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-brand-blue/10 px-2.5 py-0.5 text-xs font-medium text-brand-blue">
                {count}/{event.capacity || "—"} filled
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-blue/10 text-brand-blue">
        <Icon size={18} />
      </div>
      <div>
        <p className="text-xl font-semibold">{value}</p>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {label}
        </p>
      </div>
    </div>
  );
}
