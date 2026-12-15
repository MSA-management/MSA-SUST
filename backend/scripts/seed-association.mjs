// Real starting data: members, the 2026-27 committee (each with an account) and the Chief Adviser.
// Run from backend/: npm run db:seed-association. Safe to rerun (existing rows are kept).
// Every account gets the development password MEMBER_PASSWORD. Change it before launch.
import { connect, hasher, insertUser, MEMBER_PASSWORD, placeholderEmail } from './seed-lib.mjs';

/** [name, department code, session, phone, email, extra] */
const MEMBERS = [
  ['Hasin Ishrak', 'SWE', '2022-23', '01799294444', '2022831046@student.sust.edu'],
  ['Pramit Pallab Sarker', 'SWE', '2022-23', '+880 1886-171075', '2022831011@student.sust.edu'],
  ['Shagnik Paul Arko', 'SWE', '2022-23', '+880 1701-808656', '2022831004@student.sust.edu'],
  ['Syed Sabit Ullah', 'CEP', '2022-23', '015-679-66399'],
  ['Robin Mia', 'OCG', '2022-23', '+880 1933-702754'],
  ['Swaccha Quraishi', 'FES', '2022-23', '+880 1893-382599'],
  ['Labib Nahdi', 'GEE', '2021-22', '+880 1789-155747'],
  ['Hridoy Hasan', 'STA', '2021-22', '01302860371'],
  ['Farhan Rafid', 'CEE', '2024-25', '01885511413'],
  ['Wasse Iqbal', 'MEE', '2024-25', '01738111614'],
  ['Mir Arnob', 'CEE', '2024-25', '01951230961'],
  ['Mohammad Obaidullah', 'STA', '2021-22', '01600504097'],
  ['Nahian Mustafa', 'SWE', '2024-25', '01758291771'],
  ['Rohan Akanda', 'OCG', '2022-23', '+880 1975-074433'],
  ['Tamin Reza Foysal', 'MAT', '2023-24', '+880 1316-171082'],
  ['Mehedi Hasan Depto', 'CSE', '2014-15', '+880 1836-965285', null, { upazila: 'Mymensingh Sadar', graduated: true }],
  // Second list (2026-12-15)
  ['Ihsan Iqbal', 'BNG', '2022-23', '01816150525'],
  ['Rezuan Hasan', 'ANP', '2022-23', '01919054532'],
  ['Mahfuzul Haque Siyem', 'SWE', '2022-23', '+880 1645-363565', '2022831018@student.sust.edu', { upazila: 'Fulbaria' }],
  ['Mehedi Hasan Maruf', 'SWE', '2022-23', '+880 1308-301783', '2022831001@student.sust.edu', { upazila: 'Fulbaria' }],
  ['Uthpol Ghosh', 'SWE', '2021-22', '+880 1612-466128', null, { upazila: 'Muktagachha' }],
  ['Tushar Das', 'SWE', '2021-22', '+880 1736-221011'],
  ['Muhib Hasan Emon', 'PHY', '2022-23', '+880 1788-510308'],
  ['Sumon Hossen', 'IPE', '2022-23', '01992775031'],
  ['Sanowar Shikder', 'SCW', '2021-22', '01786178764'],
  ['Umme Jamila Raha', 'SOC', '2022-23', '+880 1775-781292'],
  ['Safiul Hasan Safat', 'SWE', '2021-22', '+880 1306-649611'],
  // Third list (2026-12-15). Abroad: phones in the country's format; numbers for Depto and Kawsar
  // are placeholders (Depto's is in the US 555-01xx range reserved for fiction).
  ['Bijon Saha', 'SWE', '2019-20', '+880 1602-099467', '2019831011@student.sust.edu', { graduated: true }],
  ['Abu Saleh Depto', 'CSE', '2014-15', '+1 512-555-0147', null, { graduated: true, country: 'United States' }],
  ['Rumman Hasnayen', 'CSE', '2013-14', '+880 1572-915649', null, { graduated: true, country: 'United States' }],
  ['Kawsar Ahmed', 'MEE', '2018-19', '+49 1514 2837 609', null, { graduated: true, country: 'Germany' }],
];

/** Studies after SUST, by username: [institution, degree, subject, start year, end year (null = now)]. */
const FURTHER_STUDY = {
  'abu.depto': ['Texas University, Texas, USA', "Master's", 'Computer Science', 2024, null],
  'rumman.hasnayen': ['Missouri State University, Missouri, USA', "Master's", 'Computer Science', 2023, null],
  'kawsar.ahmed': ['Berlin University, Berlin, Germany', "Master's", 'Mechanical Engineering', 2024, null],
};

/** Everyone studied (or studies) here; the seed adds it to every member's education. */
const SUST = 'Shahjalal University of Science and Technology';

/** Committee 2026-27 in display order: [name, department code, session, post, phone?]. */
const COMMITTEE = [
  ['Jahid Hasan', 'BNG', '2021-22', 'President'],
  ['Shakaria Alam', 'SCW', '2021-22', 'General Secretary'],
  ['Marjana Sadia Afrin Mimi', 'PAD', '2021-22', 'Senior Vice President'],
  ['Swarupa Shreemitra Chanda', 'SOC', '2021-22', 'Vice President'],
  ['Bristy Sarkar', 'PAD', '2021-22', 'Vice President'],
  ['M. H. R. Habib', 'SCW', '2021-22', 'Vice President'],
  ['Ajijul Hakim Rahim', 'SOC', '2022-23', 'Organizing Secretary', '01951214829'],
  ['Ibrahim Khalil Nion', 'CHE', '2023-24', 'Assistant Organizing Secretary'],
  ['Rakib Hasan', 'ANP', '2023-24', 'Assistant Organizing Secretary'],
  ['Md. Atikur Rahman Ovi', 'SOC', '2023-24', 'Assistant Organizing Secretary'],
  ['Mahmud Al Hasan', 'SOC', '2022-23', 'Treasurer'],
  ['Md. Shoyon Mahmud', 'BNG', '2023-24', 'Assistant Treasurer'],
  ['Masuda Akter Aksa', 'STA', '2023-24', 'Assistant Treasurer'],
  ['Mustakim Billah', 'PAD', '2022-23', 'Cultural Secretary'],
  ['Kazi Samiha Rahman', 'SOC', '2022-23', 'Cultural Secretary'],
  ['Sheuly Sultana Rupa', 'PSS', '2023-24', 'Assistant Cultural Secretary'],
  ['Maimuna Tasneem', 'SCW', '2023-24', 'Assistant Cultural Secretary'],
  ['Ashfaqur Rahman', 'PSS', '2022-23', 'Sports Secretary'],
  ['Mahadi Hasan', 'SOC', '2023-24', 'Assistant Sports Secretary'],
  ['Talha Zubayer', 'SOC', '2022-23', 'Publicity Secretary'],
  ['Md. Nafiuzzaman', 'SOC', '2023-24', 'Assistant Publicity Secretary'],
  ['Ihsan Khan', 'BNG', '2022-23', 'Office Secretary'],
  ['Nafis Imtiaz Rohan', 'STA', '2022-23', 'Social Welfare Secretary'],
  // Committee list: PSS "2022-22"; her own entry later said SOC 2022-23. Kept PSS 2022-23.
  ['Mahfuza Jannat Mim', 'PSS', '2022-23', 'Women Welfare Secretary', '01716296216'],
];

/** Committee post dropdown, in rank order. */
const POSTS = [
  'President',
  'Senior Vice President',
  'Vice President',
  'General Secretary',
  'Organizing Secretary',
  'Assistant Organizing Secretary',
  'Treasurer',
  'Assistant Treasurer',
  'Cultural Secretary',
  'Assistant Cultural Secretary',
  'Sports Secretary',
  'Assistant Sports Secretary',
  'Publicity Secretary',
  'Assistant Publicity Secretary',
  'Office Secretary',
  'Social Welfare Secretary',
  'Women Welfare Secretary',
];

/** Member photos, already uploaded to (and cropped in) Cloudinary. Used only when the member has none. */
const CLOUDINARY = 'https://res.cloudinary.com/wxmg40qd/image/upload/';
const PHOTOS = {
  'jahid.hasan': `${CLOUDINARY}v1797275948/msa/profiles/u129-1797275946204.jpg`,
  'shakaria.alam': `${CLOUDINARY}v1797275952/msa/profiles/u130-1797275951736.jpg`,
  'mhr.habib': `${CLOUDINARY}v1797275950/msa/profiles/u134-1797275949600.jpg`,
  'ajijul.rahim': `${CLOUDINARY}v1797276274/msa/profiles/u163-1797276273466.jpg`,
  'mahmud.hasan': `${CLOUDINARY}v1797275954/msa/profiles/u138-1797275953290.jpg`,
  'hasin.ishrak': `${CLOUDINARY}v1797276339/msa/profiles/u113-1797276337814.jpg`,
  'pramit.sarker': `${CLOUDINARY}v1797276342/msa/profiles/u114-1797276341274.jpg`,
  'shagnik.arko': `${CLOUDINARY}v1797276376/msa/profiles/u115-1797276374692.jpg`,
  'labib.nahdi': `${CLOUDINARY}v1797276347/msa/profiles/u119-1797276346900.jpg`,
  'rohan.akanda': `${CLOUDINARY}v1797276348/msa/profiles/u126-1797276347925.jpg`,
  'swaccha.quraishi': `${CLOUDINARY}v1797276351/msa/profiles/u118-1797276349956.jpg`,
  'tushar.das': `${CLOUDINARY}v1797276709/msa/profiles/u157-1797276705417.jpg`,
  'uthpol.ghosh': `${CLOUDINARY}v1797276714/msa/profiles/u156-1797276710530.jpg`,
  'mehedi.maruf': `${CLOUDINARY}v1797276722/msa/profiles/u155-1797276717436.jpg`,
  'mahfuzul.siyem': `${CLOUDINARY}v1797276724/msa/profiles/u154-1797276723886.jpg`,
  'bijon.saha': `${CLOUDINARY}v1797306671/msa/profiles/u164-1797306671785.jpg`,
  'abu.depto': `${CLOUDINARY}v1797306673/msa/profiles/u165-1797306673690.jpg`,
  'rumman.hasnayen': `${CLOUDINARY}v1797306667/msa/profiles/u166-1797306665894.jpg`,
  'kawsar.ahmed': `${CLOUDINARY}v1797306669/msa/profiles/u167-1797306669693.jpg`,
};

const NEW_DEPARTMENTS = ['Forestry and Environmental Science (FES)'];

const CHIEF_ADVISER = {
  name: 'Dr. Md. Mozammel Hoque',
  department: 'FET',
  post: 'Chief Adviser · Vice-Chancellor, Habiganj Agricultural University · Professor',
  email: 'hoque-fet@sust.edu',
  phone: '+8801715492961',
  photoUrl: `${CLOUDINARY}v1797274798/msa/advisors/mozammel-hoque.jpg`,
};

// ---------- Helpers ----------

/**
 * "+880 1886-171075" → "01886171075" (the format the API stores); a foreign number keeps its
 * country code: "+49 1514 2837 609" → "+4915142837609".
 */
function phone(raw) {
  let digits = raw.replace(/\D/g, '');
  if (raw.trim().startsWith('+') && !digits.startsWith('880')) return `+${digits}`;
  if (digits.startsWith('880')) digits = digits.slice(2);
  if (!/^01\d{9}$/.test(digits)) throw new Error(`Bad phone ${raw}`);
  return digits;
}

/** "Md. Atikur Rahman Ovi" → "atikur.ovi", "M. H. R. Habib" → "mhr.habib". */
function username(name) {
  const tokens = name.toLowerCase().split(/\s+/);
  const words = tokens.filter((t) => !t.endsWith('.'));
  if (words.length === 1) return `${tokens.slice(0, -1).map((t) => t[0]).join('')}.${words[0]}`;
  return `${words[0]}.${words[words.length - 1]}`;
}

const db = await connect();
const hash = await hasher.hash(MEMBER_PASSWORD);

const departmentId = async (code) => {
  const { rows } = await db.query(`select id from department where name like $1`, [`%(${code})`]);
  if (!rows[0]) throw new Error(`Missing department ${code}`);
  return rows[0].id;
};

const usedNames = new Set();
async function addAccount(name, code, session, extra = {}) {
  const user = username(name);
  if (usedNames.has(user)) throw new Error(`Username clash: ${user}`);
  usedNames.add(user);
  // Given upazila, or a random one until the member sets their own.
  const upazilaId = extra.upazila
    ? (await db.query('select id from upazila where name = $1', [extra.upazila])).rows[0].id
    : (await db.query('select id from upazila where active order by random() limit 1')).rows[0].id;
  const result = await insertUser(
    db,
    {
      username: user,
      // Placeholder address when none was given; hidden so it never shows on a profile.
      email: extra.email ?? placeholderEmail(user),
      email_visibility: extra.email ? 'members' : 'hidden',
      full_name: name,
      session,
      department_id: await departmentId(code),
      upazila_id: upazilaId,
      is_graduated: extra.graduated ?? false,
      phone: extra.phone ?? null,
      country: extra.country ?? null,
    },
    hash,
  );
  // Fill in a phone that arrived later (e.g. a committee member's own entry).
  if (!result.created && extra.phone) {
    await db.query('update "user" set phone = $1 where id = $2 and phone is null', [extra.phone, result.id]);
  }
  return result;
}

// ---------- Lists ----------

for (const name of NEW_DEPARTMENTS) {
  await db.query('insert into department (name) values ($1) on conflict (name) do nothing', [name]);
}
for (const [i, name] of POSTS.entries()) {
  const { rows } = await db.query('select id from committee_post where name = $1', [name]);
  if (rows[0]) await db.query('update committee_post set rank = $1 where id = $2', [i + 1, rows[0].id]);
  else await db.query('insert into committee_post (name, rank) values ($1, $2)', [name, i + 1]);
}

// ---------- Members ----------

let created = 0;
for (const [name, code, session, tel, email, extra] of MEMBERS) {
  const r = await addAccount(name, code, session, { ...extra, phone: phone(tel), email });
  if (r.created) created++;
}
console.log(`Members: ${created} created, ${MEMBERS.length - created} already there`);

// ---------- Education ----------

/** Adds an education entry unless the member already has one at that institution. */
async function addEducation(userId, [institution, degree, subject, startYear, endYear]) {
  const { rows } = await db.query('select 1 from education where user_id = $1 and lower(institution) = lower($2)', [userId, institution]);
  if (rows[0]) return false;
  await db.query(
    'insert into education (user_id, institution, degree, subject, start_year, end_year) values ($1, $2, $3, $4, $5, $6)',
    [userId, institution, degree, subject, startYear, endYear],
  );
  return true;
}

// SUST bachelor's for every member account (not staff; advisors are teachers there, not students).
// Subject = department without its code; four years from the session, open while still studying.
const { rows: students } = await db.query(
  `select u.id, u.session, u.is_graduated, d.name as department
     from "user" u join department d on d.id = u.department_id
    where u.role = 'member' and u.status <> 'deleted' and u.session is not null
      and not exists (select 1 from advisor a where a.user_id = u.id)`,
);
let sust = 0;
for (const s of students) {
  const start = Number(s.session.slice(0, 4));
  const subject = s.department.replace(/\s*\([^)]*\)\s*$/, '');
  if (await addEducation(s.id, [SUST, "Bachelor's (Honours / Pass)", subject, start, s.is_graduated ? start + 4 : null])) sust++;
}
let further = 0;
for (const [user, entry] of Object.entries(FURTHER_STUDY)) {
  const { rows: [u] } = await db.query('select id from "user" where username = $1', [user]);
  if (u && (await addEducation(u.id, entry))) further++;
}
console.log(`Education: ${sust} SUST entries, ${further} further studies added`);

// ---------- Committee 2026-27 ----------

const staffId = async (role) => (await db.query(`select id from "user" where role = $1 order by id limit 1`, [role])).rows[0].id;
await db.query('begin');
let { rows: [committee] } = await db.query(`select id from committee_session where name = '2026-27'`);
if (!committee) {
  await db.query('update committee_session set is_current = false where is_current');
  ({ rows: [committee] } = await db.query(
    `insert into committee_session (name, start_year, end_year, is_current, status, created_by, approved_by)
     values ('2026-27', 2026, 2027, true, 'approved', $1, $2) returning id`,
    [await staffId('moderator'), await staffId('admin')],
  ));
}
let added = 0;
for (const [i, [name, code, session, post, tel]] of COMMITTEE.entries()) {
  const { id: userId } = await addAccount(name, code, session, { phone: tel ? phone(tel) : undefined });
  const { rowCount } = await db.query(
    'update committee_member set rank = $1 where committee_session_id = $2 and user_id = $3',
    [i + 1, committee.id, userId],
  );
  if (!rowCount) {
    await db.query(
      `insert into committee_member (committee_session_id, user_id, display_name, post, rank, academic_session, department_id)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [committee.id, userId, name, post, i + 1, session, await departmentId(code)],
    );
    added++;
  }
}
// The previous committee, listed in the session dropdown; its members are not known yet
// (the page shows "No data yet").
await db.query(
  `insert into committee_session (name, start_year, end_year, is_current, status, created_by, approved_by)
   select '2025-26', 2025, 2026, false, 'approved', $1, $2
   where not exists (select 1 from committee_session where name = '2025-26')`,
  [await staffId('moderator'), await staffId('admin')],
);
await db.query('commit');
console.log(`Committee 2026-27: ${added} added, ${COMMITTEE.length} in all (current, approved)`);

// ---------- Photos ----------

let photos = 0;
for (const [user, url] of Object.entries(PHOTOS)) {
  const { rows: [u] } = await db.query('select id from "user" where username = $1 and photo_url is null', [user]);
  if (!u) continue; // keep a photo the member (or an earlier run) already set
  await db.query('update "user" set photo_url = $1 where id = $2', [url, u.id]);
  await db.query('update committee_member set photo_url = $1 where user_id = $2', [url, u.id]);
  photos++;
}
console.log(`Photos: ${photos} set`);

// ---------- Chief Adviser ----------

const a = CHIEF_ADVISER;
const { rows: found } = await db.query('select id from advisor where name = $1', [a.name]);
const values = [a.name, await departmentId(a.department), a.post, a.photoUrl, a.email, phone(a.phone)];
if (found[0]) {
  await db.query(
    'update advisor set name=$1, department_id=$2, post=$3, photo_url=$4, email=$5, phone=$6 where id=$7',
    [...values, found[0].id],
  );
} else {
  await db.query('insert into advisor (name, department_id, post, photo_url, email, phone) values ($1,$2,$3,$4,$5,$6)', values);
}
console.log('Chief Adviser saved');

await db.end();
