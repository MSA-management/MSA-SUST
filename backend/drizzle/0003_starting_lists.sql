-- Starting department and upazila lists (from the frontend_main design). Admins manage them later
-- on /manage/lists. Names that already exist are left alone.
INSERT INTO "department" ("name") VALUES
  ('Architecture (ARC)'),
  ('Chemical Engineering & Polymer Science (CEP)'),
  ('Civil & Environmental Engineering (CEE)'),
  ('Computer Science & Engineering (CSE)'),
  ('Electrical & Electronic Engineering (EEE)'),
  ('Food Engineering & Tea Technology (FET)'),
  ('Industrial & Production Engineering (IPE)'),
  ('Mechanical Engineering (MEE)'),
  ('Petroleum and Mining Engineering (PME)'),
  ('Software Engineering (SWE)'),
  ('Chemistry (CHE)'),
  ('Geography and Environment (GEE)'),
  ('Mathematics (MAT)'),
  ('Oceanography (OCG)'),
  ('Physics (PHY)'),
  ('Statistics (STA)'),
  ('Anthropology (ANP)'),
  ('Bangla (BNG)'),
  ('Economics (ECO)'),
  ('English (ENG)'),
  ('Political Studies (PSS)'),
  ('Public Administration (PAD)'),
  ('Social Work (SCW)'),
  ('Sociology (SOC)'),
  ('Biochemistry and Molecular Biology (BMB)'),
  ('Genetic Engineering and Biotechnology (GEB)'),
  ('Business Administration (BAN)')
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
INSERT INTO "upazila" ("name") VALUES
  ('Bhaluka'),
  ('Dhobaura'),
  ('Fulbaria'),
  ('Gafargaon'),
  ('Gauripur'),
  ('Haluaghat'),
  ('Ishwarganj'),
  ('Muktagachha'),
  ('Mymensingh Sadar'),
  ('Nandail'),
  ('Phulpur'),
  ('Tarakanda'),
  ('Trishal')
ON CONFLICT ("name") DO NOTHING;
