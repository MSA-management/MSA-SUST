// Sample content: students, alumni, advisors and a current committee.   npm run db:seed-demo
// Run db:seed-users first (the committee is recorded as created by the moderator and approved
// by the admin). All names are made up and social links are left empty. Phone numbers are
// placeholders from the 01700-000xxx block, numbered in order. Safe to run again: existing
// usernames and an existing "2026-27" committee are left as they are. Members get
// MEMBER_PASSWORD (seed-lib.mjs).
import { connect, hasher, idByName, insertUser, MEMBER_PASSWORD, placeholderEmail } from './seed-lib.mjs';

const CSE = 'Computer Science & Engineering (CSE)';
const EEE = 'Electrical & Electronic Engineering (EEE)';
const CEE = 'Civil & Environmental Engineering (CEE)';

// [username, full name, session, department, upazila, profession, bio, address]
const STUDENTS = [
  ['tanvir.ahmed', 'Tanvir Ahmed', '2021-22', CSE, 'Trishal', 'Student', 'Loves competitive programming and football.', 'Shahjalal Hall, Sylhet'],
  ['nusrat.mim', 'Nusrat Jahan Mim', '2022-23', EEE, 'Mymensingh Sadar', 'Student', 'Interested in renewable energy and robotics.', 'Tilagarh, Sylhet'],
  ['mahmudul.hasan', 'Mahmudul Hasan', '2020-21', CEE, 'Bhaluka', 'Student', 'Volunteer with the blood donation club.', 'Kumargaon, Sylhet'],
  ['farzana.akter', 'Farzana Akter', '2023-24', 'Economics (ECO)', 'Gafargaon', 'Student', 'Debater and part-time tutor.', 'Ambarkhana, Sylhet'],
  ['rakibul.islam', 'Rakibul Islam', '2019-20', 'Physics (PHY)', 'Muktagachha', 'Student', 'Final-year student, thesis on solid-state physics.', 'Madina Market, Sylhet'],
  ['sumaiya.rahman', 'Sumaiya Rahman', '2022-23', 'Biochemistry and Molecular Biology (BMB)', 'Fulbaria', 'Student', 'Enjoys lab work and Rabindra Sangeet.', 'Subid Bazar, Sylhet'],
  ['arif.hossain', 'Arif Hossain', '2021-22', 'Software Engineering (SWE)', 'Phulpur', 'Student', 'Builds small web apps for local businesses.', 'Akhalia, Sylhet'],
  ['tasnim.ferdous', 'Tasnim Ferdous', '2024-25', 'English (ENG)', 'Nandail', 'Student', 'First-year student who writes short stories.', 'Pathantula, Sylhet'],
  ['shakil.mia', 'Shakil Mia', '2020-21', 'Industrial & Production Engineering (IPE)', 'Haluaghat', 'Student', 'Cricket team captain of the department.', 'Kumarpara, Sylhet'],
  ['jannatul.ferdous', 'Jannatul Ferdous', '2023-24', 'Statistics (STA)', 'Ishwarganj', 'Student', 'Likes data, photography and travelling.', 'Mirabazar, Sylhet'],
  ['imran.kabir', 'Imran Kabir', '2019-20', 'Mechanical Engineering (MEE)', 'Gauripur', 'Student', 'Works on the university Formula Student car.', 'Shibganj, Sylhet'],
  ['mithila.sultana', 'Mithila Sultana', '2024-25', 'Architecture (ARC)', 'Dhobaura', 'Student', 'Sketches old buildings of Mymensingh town.', 'Zindabazar, Sylhet'],
];

const ALUMNI = [
  ['rashedul.karim', 'Rashedul Karim', '2008-09', CSE, 'Mymensingh Sadar', 'Senior Software Engineer', 'Mentors students preparing for software jobs.', 'Mirpur, Dhaka'],
  ['shirin.mitu', 'Shirin Sultana Mitu', '1998-99', 'Economics (ECO)', 'Trishal', 'Branch Manager, a private bank', 'Happy to talk about careers in banking.', 'Mymensingh Sadar'],
  ['mizanur.sohel', 'Mizanur Rahman Sohel', '1995-96', CEE, 'Bhaluka', 'Executive Engineer', 'Works on rural roads and bridges.', 'Bhaluka, Mymensingh'],
  ['rokshana.parvin', 'Rokshana Parvin', '1992-93', 'Bangla (BNG)', 'Muktagachha', 'Headteacher, a girls\' high school', 'Runs a reading circle for school students.', 'Muktagachha, Mymensingh'],
  ['habibur.liton', 'Habibur Rahman Liton', '2003-04', 'Chemistry (CHE)', 'Fulbaria', 'Quality Control Chemist', 'Works in pharmaceuticals; enjoys gardening.', 'Gazipur'],
  ['sabrina.yasmin', 'Sabrina Yasmin', '2012-13', 'Business Administration (BAN)', 'Gafargaon', 'Founder, a small handicraft business', 'Supports women entrepreneurs from Mymensingh.', 'Dhanmondi, Dhaka'],
  ['nazmul.rasel', 'Nazmul Haque Rasel', '2010-11', EEE, 'Nandail', 'Assistant Engineer, a power plant', 'Organises the yearly alumni reunion.', 'Ashuganj, Brahmanbaria'],
  ['noman.ahmed', 'Abdullah Al Noman', '2005-06', 'Political Studies (PSS)', 'Phulpur', 'Journalist', 'Writes about education and local government.', 'Mymensingh Sadar'],
];

// Teachers with an account: they get the Advisor tag through the advisor table.
const TEACHERS = [
  ['shafiqul.alam', 'Dr. Shafiqul Alam', '1990-91', 'Physics (PHY)', 'Ishwarganj', 'Professor', 'Teaches condensed matter physics.', 'University Campus, Sylhet', 'Professor'],
  ['nasima.akhter', 'Dr. Nasima Akhter', '1994-95', 'Sociology (SOC)', 'Gauripur', 'Associate Professor', 'Researches migration and rural families.', 'Upashahar, Sylhet', 'Associate Professor'],
];

// Teachers without a login, shown in the advisors strip of the directory.
const ADVISORS_WITHOUT_LOGIN = [
  ['Prof. Dr. Jamal Uddin Ahmed', 'Professor', CEE, placeholderEmail('jamal.ahmed')],
  ['Md. Rafiqul Islam', 'Lecturer', 'Mathematics (MAT)', placeholderEmail('rafiqul.islam')],
  ['Dr. Selina Parveen', 'Assistant Professor', 'Genetic Engineering and Biotechnology (GEB)', placeholderEmail('selina.parveen')],
];

const POSTS = [
  'President', 'Vice-President', 'General Secretary', 'Assistant General Secretary',
  'Organizing Secretary', 'Finance Secretary', 'Cultural Secretary', 'Sports Secretary',
  'Publicity Secretary', 'Office Secretary',
];

// Committee 2026-27: post -> username (people are picked from the user table).
const COMMITTEE = [
  ['President', 'imran.kabir'],
  ['Vice-President', 'rakibul.islam'],
  ['General Secretary', 'mahmudul.hasan'],
  ['Assistant General Secretary', 'tanvir.ahmed'],
  ['Organizing Secretary', 'shakil.mia'],
  ['Finance Secretary', 'nusrat.mim'],
  ['Cultural Secretary', 'sumaiya.rahman'],
  ['Sports Secretary', 'arif.hossain'],
  ['Publicity Secretary', 'farzana.akter'],
  ['Office Secretary', 'jannatul.ferdous'],
];

const db = await connect();
try {
  await db.query('begin');
  const passwordHash = await hasher.hash(MEMBER_PASSWORD);
  let created = 0;

  let phoneNo = 10;
  const nextPhone = () => `01700000${String(phoneNo++).padStart(3, '0')}`;
  const addMember = async ([username, fullName, session, dept, upazila, profession, bio, address], graduated) => {
    const result = await insertUser(
      db,
      {
        username,
        email: placeholderEmail(username),
        full_name: fullName,
        role: 'member',
        session,
        department_id: await idByName(db, 'department', dept),
        upazila_id: await idByName(db, 'upazila', upazila),
        is_graduated: graduated,
        profession,
        bio,
        address,
        phone: nextPhone(),
        phone_visibility: 'members',
        email_visibility: graduated ? 'members' : 'hidden',
        address_visibility: 'members',
      },
      passwordHash,
    );
    if (result.created) created++;
    return result.id;
  };

  for (const s of STUDENTS) await addMember(s, false);
  for (const a of ALUMNI) await addMember(a, true);
  for (const t of TEACHERS) {
    const userId = await addMember(t, true);
    await db.query(
      `insert into advisor (name, post, department_id, user_id) values ($1, $2, $3, $4)
       on conflict (user_id) do nothing`,
      [t[1], t[8], await idByName(db, 'department', t[3]), userId],
    );
  }
  for (const [name, post, dept, email] of ADVISORS_WITHOUT_LOGIN) {
    const { rows } = await db.query('select 1 from advisor where name = $1 and user_id is null', [name]);
    if (!rows[0]) {
      await db.query('insert into advisor (name, post, department_id, email, phone) values ($1, $2, $3, $4, $5)', [
        name, post, await idByName(db, 'department', dept), email, nextPhone(),
      ]);
    }
  }
  console.log(`members: ${created} created (students, alumni, teachers); advisors added`);

  // Committee post names, in display order.
  for (const [i, name] of POSTS.entries()) {
    await db.query(
      `insert into committee_post (name, rank) values ($1, $2)
       on conflict (name) do update set rank = excluded.rank, active = true`,
      [name, i + 1],
    );
  }

  const { rows: existing } = await db.query(`select id from committee_session where name = '2026-27'`);
  if (existing[0]) {
    console.log('committee 2026-27: already exists, left unchanged');
  } else {
    const { rows: staff } = await db.query(
      `select (select id from "user" where role = 'moderator' and status = 'active' order by id limit 1) as moderator,
              (select id from "user" where role = 'admin' and status = 'active' order by id limit 1) as admin`,
    );
    const { moderator, admin } = staff[0];
    if (!moderator || !admin) throw new Error('Run npm run db:seed-users first (needs a moderator and an admin).');

    await db.query('update committee_session set is_current = false where is_current');
    const { rows: [committee] } = await db.query(
      `insert into committee_session (name, start_year, end_year, is_current, status, created_by, approved_by)
       values ('2026-27', 2026, 2027, true, 'approved', $1, $2) returning id`,
      [moderator, admin],
    );
    for (const [rank, [post, username]] of COMMITTEE.entries()) {
      const { rows: [u] } = await db.query(
        'select id, full_name, session, department_id, email, phone, photo_url from "user" where username = $1',
        [username],
      );
      await db.query(
        `insert into committee_member
           (committee_session_id, user_id, display_name, post, rank, academic_session, department_id, email, phone, photo_url)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [committee.id, u.id, u.full_name, post, rank + 1, u.session, u.department_id, u.email, u.phone, u.photo_url],
      );
    }
    console.log(`committee 2026-27: created as current with ${COMMITTEE.length} members`);
  }

  await db.query('commit');
} catch (error) {
  await db.query('rollback');
  throw error;
} finally {
  await db.end();
}
