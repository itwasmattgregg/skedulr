/**
 * Seed demo school for Skedulr MVP.
 * Requires local Supabase running and .env.local populated.
 *
 * Usage: npm run seed
 */
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureUser(email: string, password: string) {
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 });
  const existing = list?.users?.find((u) => u.email === email);
  if (existing) return existing.id;

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error || new Error("createUser failed");
  return data.user.id;
}

function mondayOf(d = new Date()) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = x.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setUTCDate(x.getUTCDate() + diff);
  return x.toISOString().slice(0, 10);
}

async function main() {
  console.log("Seeding Skedulr demo…");

  // Clean prior demo school if present
  const { data: existingSchool } = await admin
    .from("schools")
    .select("id")
    .eq("school_code", "DEMO")
    .maybeSingle();

  if (existingSchool) {
    // Delete auth users linked to this school via profiles
    const { data: profiles } = await admin
      .from("profiles")
      .select("id")
      .eq("school_id", existingSchool.id);
    for (const p of profiles || []) {
      await admin.auth.admin.deleteUser(p.id);
    }
    await admin.from("schools").delete().eq("id", existingSchool.id);
  }

  const { data: school, error: schoolErr } = await admin
    .from("schools")
    .insert({
      name: "Horizon Learning Studio",
      school_code: "DEMO",
      timezone: "America/Chicago",
      active_days: [1, 2, 3, 4, 5],
    })
    .select("*")
    .single();
  if (schoolErr || !school) throw schoolErr;

  const blockDefs = [
    { sort_order: 1, label: "Block 1", start_time: "09:00:00", end_time: "10:00:00" },
    { sort_order: 2, label: "Block 2", start_time: "10:15:00", end_time: "11:15:00" },
    { sort_order: 3, label: "Block 3", start_time: "11:30:00", end_time: "12:30:00" },
    { sort_order: 4, label: "Block 4", start_time: "13:30:00", end_time: "14:30:00" },
    { sort_order: 5, label: "Block 5", start_time: "14:45:00", end_time: "15:45:00" },
    { sort_order: 6, label: "Block 6", start_time: "16:00:00", end_time: "17:00:00" },
  ];

  const { data: blocks, error: blockErr } = await admin
    .from("time_blocks")
    .insert(blockDefs.map((b) => ({ ...b, school_id: school.id })))
    .select("*");
  if (blockErr || !blocks) throw blockErr;

  const adminId = await ensureUser("admin@demo.skedulr.local", "password123");
  const teacherId = await ensureUser(
    "teacher@demo.skedulr.local",
    "password123",
  );

  await admin.from("profiles").upsert([
    {
      id: adminId,
      school_id: school.id,
      role: "admin",
      display_name: "Alex Admin",
    },
    {
      id: teacherId,
      school_id: school.id,
      role: "teacher",
      display_name: "Taylor Teacher",
    },
  ]);

  const students = [
    { name: "Ava Student", code: "AVA1", pin: "1234" },
    { name: "Ben Student", code: "BEN2", pin: "1234" },
    { name: "Cora Student", code: "CORA3", pin: "1234" },
  ];

  const studentIds: string[] = [];
  for (const s of students) {
    const email = `${s.code.toLowerCase()}@demo.skedulr.local`;
    const id = await ensureUser(email, `seed-${s.code}`);
    await admin.from("profiles").upsert({
      id,
      school_id: school.id,
      role: "student",
      display_name: s.name,
    });
    const pin_hash = await bcrypt.hash(s.pin, 10);
    const { data: st, error: stErr } = await admin
      .from("students")
      .insert({
        profile_id: id,
        school_id: school.id,
        login_code: s.code,
        pin_hash,
        grade: "6",
      })
      .select("id")
      .single();
    if (stErr) throw stErr;
    studentIds.push(st.id);
  }

  const b = (n: number) => blocks.find((x) => x.sort_order === n)!.id;

  const offeringDefs = [
    {
      title: "Maker Lab",
      type: "class" as const,
      capacity: 8,
      meetings: [
        { day: 1, block: 1 },
        { day: 3, block: 1 },
        { day: 5, block: 1 },
      ],
    },
    {
      title: "Story Workshop",
      type: "class" as const,
      capacity: 10,
      meetings: [
        { day: 1, block: 2 },
        { day: 2, block: 2 },
        { day: 3, block: 2 },
        { day: 4, block: 2 },
        { day: 5, block: 2 },
      ],
    },
    {
      title: "Outdoor Science",
      type: "class" as const,
      capacity: 12,
      meetings: [
        { day: 2, block: 3 },
        { day: 4, block: 3 },
      ],
    },
    {
      title: "Math Studio",
      type: "class" as const,
      capacity: 10,
      meetings: [
        { day: 1, block: 3 },
        { day: 3, block: 3 },
        { day: 5, block: 3 },
      ],
    },
    {
      title: "Art Atelier",
      type: "class" as const,
      capacity: 8,
      meetings: [
        { day: 1, block: 4 },
        { day: 5, block: 5 },
      ],
    },
    {
      title: "Music Ensemble",
      type: "class" as const,
      capacity: 15,
      meetings: [
        { day: 2, block: 4 },
        { day: 4, block: 4 },
      ],
    },
    {
      title: "Quiet Study",
      type: "study_hour" as const,
      capacity: 20,
      meetings: [1, 2, 3, 4, 5].flatMap((day) =>
        [1, 2, 3, 4, 5, 6].map((block) => ({ day, block })),
      ),
    },
    {
      title: "Movement & Play",
      type: "class" as const,
      capacity: 16,
      meetings: [
        { day: 1, block: 5 },
        { day: 2, block: 5 },
        { day: 3, block: 5 },
        { day: 4, block: 5 },
        { day: 5, block: 4 },
      ],
    },
    {
      title: "Community Circle",
      type: "class" as const,
      capacity: 30,
      meetings: [
        { day: 1, block: 6 },
        { day: 2, block: 6 },
        { day: 3, block: 6 },
        { day: 4, block: 6 },
        { day: 5, block: 6 },
      ],
    },
  ];

  const classOfferingIds: string[] = [];

  for (const def of offeringDefs) {
    const { data: off, error: offErr } = await admin
      .from("offerings")
      .insert({
        school_id: school.id,
        teacher_id: teacherId,
        title: def.title,
        type: def.type,
        capacity: def.capacity,
        active: true,
      })
      .select("*")
      .single();
    if (offErr || !off) throw offErr;

    if (def.type === "class") classOfferingIds.push(off.id);

    const rows = def.meetings.map((m) => ({
      offering_id: off.id,
      day_of_week: m.day,
      time_block_id: b(m.block),
    }));
    const { error: mErr } = await admin.from("offering_meetings").insert(rows);
    if (mErr) throw mErr;
  }

  // Rules: max 2 study hours / day, max 6 / week; at least 1 of first 3 classes
  await admin.from("scheduling_rules").insert([
    {
      school_id: school.id,
      rule: { type: "max_study_hours", scope: "day", max: 2 },
    },
    {
      school_id: school.id,
      rule: { type: "max_study_hours", scope: "week", max: 6 },
    },
    {
      school_id: school.id,
      rule: {
        type: "min_from_set",
        offering_ids: classOfferingIds.slice(0, 3),
        min: 1,
        label: "At least 1 core elective",
      },
    },
  ]);

  const weekStart = mondayOf();
  const { error: weekErr } = await admin.from("scheduling_weeks").insert({
    school_id: school.id,
    week_start: weekStart,
    status: "open",
  });
  if (weekErr) throw weekErr;

  console.log(`
Seed complete.

School code: DEMO

Staff:
  admin@demo.skedulr.local / password123
  teacher@demo.skedulr.local / password123

Students (school DEMO, PIN 1234):
  AVA1, BEN2, CORA3

Open week: ${weekStart}
`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
