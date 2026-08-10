import galleryReunion from "@/assets/gallery-reunion.jpg";
import galleryFreshers from "@/assets/gallery-freshers.jpg";
import galleryCultural from "@/assets/gallery-cultural.jpg";
import galleryPicnic from "@/assets/gallery-picnic.jpg";

export type MemberType = "Student" | "Alumni" | "Teacher";

export type Member = {
  id: string;
  name: string;
  type: MemberType;
  regNo: string;
  department: string;
  batch: string;
  hometown: string;
  sylhetLocation: string;
  email: string;
  workplace?: string | undefined;
  bio: string;
  skills: string[];
};

export type MsaEvent = {
  id: string;
  title: string;
  date: string; // ISO
  audience: string;
  location: string;
  description: string;
  kind: "Event" | "Announcement";
};

export const DEPARTMENTS = [
  "Computer Science & Engineering",
  "Electrical & Electronic Engineering",
  "Business Administration",
  "Economics",
  "English",
  "Agriculture",
];

export const BATCHES = ["2016", "2017", "2018", "2019", "2020", "2021", "2022"];

export const HOMETOWNS = [
  "Mymensingh Sadar",
  "Trishal",
  "Fulbaria",
  "Gouripur",
  "Muktagacha",
  "Bhaluka",
];

export const SYLHET_LOCATIONS = [
  "Zindabazar",
  "Subid Bazar",
  "Amberkhana",
  "Tilagor",
  "Akhalia",
  "Shibganj",
];

export const avatarFor = (name: string) =>
  `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(name)}&backgroundColor=c7d2fe,e0e7ff,ddd6fe&radius=50`;

const names = [
  "Tanvir Ahmed",
  "Nusrat Jahan",
  "Rafiqul Islam",
  "Sadia Afrin",
  "Mahmudul Hasan",
  "Farhana Akter",
  "Shakib Rahman",
  "Ishrat Binte Noor",
  "Kamrul Hoque",
  "Sumaiya Tabassum",
  "Arifur Rahman",
  "Jannatul Ferdous",
  "Mizanur Rahman",
  "Rumana Parvin",
  "Asif Mahmud",
  "Tahmina Sultana",
  "Naimul Karim",
  "Sharmin Akhter",
];

export const MEMBERS: Member[] = names.map((name, i) => {
  const type: MemberType = i % 7 === 0 ? "Teacher" : i % 3 === 0 ? "Alumni" : "Student";
  return {
    id: `m-${i + 1}`,
    name,
    type,
    regNo: `MSA-${2016 + (i % 7)}-${(1043 + i * 17).toString().padStart(4, "0")}`,
    department: DEPARTMENTS[i % DEPARTMENTS.length]!,
    batch: BATCHES[i % BATCHES.length]!,
    hometown: HOMETOWNS[i % HOMETOWNS.length]!,
    sylhetLocation: SYLHET_LOCATIONS[i % SYLHET_LOCATIONS.length]!,
    email: `${name.toLowerCase().replace(/\s+/g, ".")}@msa.org.bd`,
    workplace:
      type === "Alumni"
        ? ["BRAC Bank", "Grameenphone", "Therap BD", "Ministry of Health"][i % 4]!
        : type === "Teacher"
          ? "Sylhet Campus Faculty"
          : undefined,
    bio: "Active member of the Mymensingh Student Association, contributing to mentorship and community programs in Sylhet.",
    skills: [
      ["Mentorship", "Public Speaking"],
      ["Research", "Data Analysis"],
      ["Event Management", "Photography"],
      ["Fundraising", "Design"],
    ][i % 4]!,
  };
});

export const INITIAL_EVENTS: MsaEvent[] = [
  {
    id: "e-1",
    title: "Annual Reunion 2026",
    date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 21).toISOString(),
    audience: "All Members",
    location: "Zindabazar Community Hall, Sylhet",
    description:
      "A full day of reconnecting — cultural night, alumni talks, and dinner for every generation of the association.",
    kind: "Event",
  },
  {
    id: "e-2",
    title: "Mentorship Circle: Career in Tech",
    date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 6).toISOString(),
    audience: "Students",
    location: "Online · Google Meet",
    description:
      "Alumni engineers walk current students through internships, portfolios, and the first two years of a tech career.",
    kind: "Event",
  },
  {
    id: "e-3",
    title: "Winter Scholarship Applications Open",
    date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 12).toISOString(),
    audience: "Students",
    location: "Association Office",
    description:
      "Need-based student support fund is now accepting applications. Submit your documents to the Publication Secretary.",
    kind: "Announcement",
  },
];

export type GalleryFolder = {
  id: string;
  title: string;
  year: string;
  cover: string;
  photos: { src: string; caption: string }[];
};

export const GALLERY: GalleryFolder[] = [
  {
    id: "reunion-2025",
    title: "Annual Reunion 2025",
    year: "2025",
    cover: galleryReunion,
    photos: [
      { src: galleryReunion, caption: "Reunion dinner, Zindabazar" },
      { src: galleryCultural, caption: "Cultural night performance" },
      { src: galleryPicnic, caption: "Morning gathering" },
      { src: galleryFreshers, caption: "Registration desk" },
    ],
  },
  {
    id: "freshers-2025",
    title: "Freshers Orientation",
    year: "2025",
    cover: galleryFreshers,
    photos: [
      { src: galleryFreshers, caption: "Welcome session" },
      { src: galleryReunion, caption: "Senior-junior meetup" },
      { src: galleryCultural, caption: "Evening program" },
    ],
  },
  {
    id: "cultural-2024",
    title: "Cultural Night 2024",
    year: "2024",
    cover: galleryCultural,
    photos: [
      { src: galleryCultural, caption: "Main stage" },
      { src: galleryReunion, caption: "Backstage crew" },
      { src: galleryPicnic, caption: "After party" },
    ],
  },
  {
    id: "picnic-2024",
    title: "Spring Picnic 2024",
    year: "2024",
    cover: galleryPicnic,
    photos: [
      { src: galleryPicnic, caption: "Tea garden, Sylhet" },
      { src: galleryFreshers, caption: "Group games" },
      { src: galleryCultural, caption: "Evening singing" },
    ],
  },
];

export type CommitteeMember = {
  name: string;
  post: string;
  tier: "lead" | "exec";
  department: string;
  batch: string;
};

export const COMMITTEE: CommitteeMember[] = [
  {
    name: "Rafiqul Islam",
    post: "General Secretary",
    tier: "lead",
    department: "Business Administration",
    batch: "2017",
  },
  {
    name: "Nusrat Jahan",
    post: "Vice President",
    tier: "lead",
    department: "Economics",
    batch: "2018",
  },
  {
    name: "Asif Mahmud",
    post: "Publication Secretary",
    tier: "lead",
    department: "Computer Science & Engineering",
    batch: "2019",
  },
  {
    name: "Sadia Afrin",
    post: "Executive Member",
    tier: "exec",
    department: "English",
    batch: "2020",
  },
  {
    name: "Kamrul Hoque",
    post: "Executive Member",
    tier: "exec",
    department: "Agriculture",
    batch: "2019",
  },
  {
    name: "Tahmina Sultana",
    post: "Executive Member",
    tier: "exec",
    department: "Electrical & Electronic Engineering",
    batch: "2021",
  },
];