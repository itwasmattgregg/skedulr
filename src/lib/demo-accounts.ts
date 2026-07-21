/** Public demo credentials from supabase/seed.sql — safe to show in the UI. */

export const DEMO_SCHOOL_CODE = "DEMO";

export const DEMO_STUDENTS = [
  {
    label: "Ava",
    schoolCode: DEMO_SCHOOL_CODE,
    loginCode: "AVA1",
    pin: "1234",
  },
  {
    label: "Ben",
    schoolCode: DEMO_SCHOOL_CODE,
    loginCode: "BEN2",
    pin: "1234",
  },
  {
    label: "Cora",
    schoolCode: DEMO_SCHOOL_CODE,
    loginCode: "CORA3",
    pin: "1234",
  },
] as const;

export const DEMO_STAFF = [
  {
    label: "Admin",
    email: "admin@demo.skedulr.local",
    password: "password123",
  },
  {
    label: "Teacher",
    email: "teacher@demo.skedulr.local",
    password: "password123",
  },
] as const;
