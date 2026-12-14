// app/signup/page.jsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { ImagePlus, X } from "lucide-react";
import BatchAutocomplete from "@/components/BatchAutocomplete";

const MAX_IMAGE_SIZE_BYTES = 100 * 1024;

const departmentGroups = [
  { group: "School of Applied Sciences & Technology", options: [
    "Architecture (ARC)", "Chemical Engineering & Polymer Science (CEP)",
    "Civil & Environmental Engineering (CEE)", "Computer Science & Engineering (CSE)",
    "Electrical & Electronic Engineering (EEE)", "Food Engineering & Tea Technology (FET)",
    "Industrial & Production Engineering (IPE)", "Mechanical Engineering (MEE)",
    "Petroleum and Mining Engineering (PME)", "Software Engineering (SWE)",
  ]},
  { group: "School of Physical Sciences", options: [
    "Chemistry (CHE)", "Geography and Environment (GEE)", "Mathematics (MAT)",
    "Oceanography (OCG)", "Physics (PHY)", "Statistics (STA)",
  ]},
  { group: "School of Social Sciences", options: [
    "Anthropology (ANP)", "Bangla (BNG)", "Economics (ECO)", "English (ENG)",
    "Political Studies (PSS)", "Public Administration (PAD)", "Social Work (SCW)", "Sociology (SOC)",
  ]},
  { group: "School of Life Sciences", options: [
    "Biochemistry and Molecular Biology (BMB)", "Genetic Engineering and Biotechnology (GEB)",
  ]},
  { group: "School of Management & Business Administration", options: [
    "Business Administration (BAN)",
  ]},
];

const upazilas = [
  "Bhaluka", "Dhobaura", "Fulbaria", "Gafargaon", "Gauripur", "Haluaghat",
  "Ishwarganj", "Muktagachha", "Mymensingh Sadar", "Nandail", "Phulpur",
  "Tarakanda", "Trishal",
];

const inputClass =
  "w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-blue dark:border-neutral-700 dark:bg-neutral-900";

export default function SignUpPage() {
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
    password: "",
    confirmPassword: "",
  });

  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageError, setImageError] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setImageError(`That image is ${(file.size / 1024).toFixed(0)}KB. Please choose one under 100KB.`);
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

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log("Sign up submitted:", { ...form, image });
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col px-4 py-8 sm:px-6">
      <h1 className="mb-2 text-center text-2xl font-semibold">Join the Association</h1>
      <p className="mb-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
        Fill in your details to become a member.
      </p>

      <div className="rounded-lg border border-neutral-200 p-6 transition-all hover:-translate-y-1 hover:border-brand-blue hover:shadow-md dark:border-neutral-800 dark:hover:border-brand-blue sm:p-8">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium">Full Name</label>
            <input id="name" name="name" type="text" required value={form.name} onChange={handleChange} className={inputClass} />
          </div>

          <div>
            <label htmlFor="registrationNumber" className="mb-1 block text-sm font-medium">Registration Number</label>
            <input id="registrationNumber" name="registrationNumber" type="text" required value={form.registrationNumber} onChange={handleChange} className={inputClass} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="department" className="mb-1 block text-sm font-medium">Department</label>
              <select id="department" name="department" required value={form.department} onChange={handleChange} className={inputClass}>
                <option value="" disabled>Select department</option>
                {departmentGroups.map(({ group, options }) => (
                  <optgroup key={group} label={group}>
                    {options.map((d) => <option key={d} value={d}>{d}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="batch" className="mb-1 block text-sm font-medium">Batch</label>
              <BatchAutocomplete value={form.batch} onChange={handleChange} name="batch" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="phone" className="mb-1 block text-sm font-medium">Phone Number</label>
              <input id="phone" name="phone" type="tel" required value={form.phone} onChange={handleChange} className={inputClass} />
            </div>

            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-medium">Email</label>
              <input id="email" name="email" type="email" required value={form.email} onChange={handleChange} className={inputClass} />
            </div>
          </div>

          <div>
            <label htmlFor="profession" className="mb-1 block text-sm font-medium">Profession</label>
            <input id="profession" name="profession" type="text" required value={form.profession} onChange={handleChange} className={inputClass} />
          </div>

          <div>
            <label htmlFor="role" className="mb-1 block text-sm font-medium">Role</label>
            <select id="role" name="role" required value={form.role} onChange={handleChange} className={inputClass}>
              <option value="student">Student</option>
              <option value="alumni">Alumni</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>

          <div>
            <label htmlFor="upazila" className="mb-1 block text-sm font-medium">Upazila</label>
            <select id="upazila" name="upazila" required value={form.upazila} onChange={handleChange} className={inputClass}>
              <option value="" disabled>Select upazila</option>
              {upazilas.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="presentAddress" className="mb-1 block text-sm font-medium">Present Address</label>
            <textarea id="presentAddress" name="presentAddress" rows={2} required value={form.presentAddress} onChange={handleChange} className={`${inputClass} resize-none`} />
          </div>

          <div>
            <label htmlFor="permanentAddress" className="mb-1 block text-sm font-medium">Permanent Address</label>
            <textarea id="permanentAddress" name="permanentAddress" rows={2} required value={form.permanentAddress} onChange={handleChange} className={`${inputClass} resize-none`} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Profile Image <span className="font-normal text-neutral-400">(optional, max 100KB)</span>
            </label>

            {imagePreview ? (
              <div className="flex items-center gap-3">
                <img src={imagePreview} alt="Selected preview" className="h-16 w-16 rounded-full object-cover" />
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    {image?.name} ({(image.size / 1024).toFixed(0)}KB)
                  </span>
                  <button type="button" onClick={removeImage} className="flex w-fit items-center gap-1 text-xs font-medium text-brand-red hover:underline">
                    <X size={12} /> Remove
                  </button>
                </div>
              </div>
            ) : (
              <label htmlFor="image" className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-neutral-300 px-3 py-4 text-sm text-neutral-500 hover:border-brand-blue hover:text-brand-blue dark:border-neutral-700 dark:text-neutral-400">
                <ImagePlus size={16} /> Click to upload an image
              </label>
            )}

            <input id="image" name="image" type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
            {imageError && <p className="mt-1.5 text-xs text-brand-red">{imageError}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="password" className="mb-1 block text-sm font-medium">Password</label>
              <input id="password" name="password" type="password" required value={form.password} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium">Confirm Password</label>
              <input id="confirmPassword" name="confirmPassword" type="password" required value={form.confirmPassword} onChange={handleChange} className={inputClass} />
            </div>
          </div>

          <button type="submit" className="mt-2 rounded-md bg-brand-blue px-4 py-2 text-sm font-medium text-white hover:opacity-90">
            Create Account
          </button>
        </form>
      </div>

      <p className="mt-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
        Already have an account?{" "}
        <Link href="/signin" className="font-medium text-brand-blue">Sign in</Link>
      </p>
    </div>
  );
}