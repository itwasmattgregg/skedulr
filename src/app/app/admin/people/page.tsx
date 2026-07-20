"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type PersonRow = {
  id: string;
  display_name: string;
  role: string;
  login_code?: string;
};

export default function PeoplePage() {
  const [people, setPeople] = useState<PersonRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [teacherName, setTeacherName] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");

  const [studentName, setStudentName] = useState("");
  const [loginCode, setLoginCode] = useState("");
  const [pin, setPin] = useState("");
  const [grade, setGrade] = useState("");

  async function load() {
    const supabase = createClient();
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, role")
      .order("display_name");
    const { data: students } = await supabase
      .from("students")
      .select("profile_id, login_code");
    const loginByProfile = new Map(
      (students || []).map((s) => [s.profile_id, s.login_code]),
    );
    setPeople(
      (profiles || []).map((p) => ({
        ...p,
        login_code: loginByProfile.get(p.id),
      })),
    );
  }

  useEffect(() => {
    load();
  }, []);

  async function createTeacher(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "teacher",
        displayName: teacherName,
        email: teacherEmail,
        password: teacherPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error);
      return;
    }
    setMessage("Teacher created");
    setTeacherName("");
    setTeacherEmail("");
    setTeacherPassword("");
    await load();
  }

  async function createStudent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "student",
        displayName: studentName,
        loginCode,
        pin,
        grade: grade || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error);
      return;
    }
    setMessage("Student created");
    setStudentName("");
    setLoginCode("");
    setPin("");
    setGrade("");
    await load();
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 md:px-8">
      <h1 className="font-display text-3xl">People</h1>
      <p className="mt-1 text-[var(--muted)]">
        Create teachers (email) and students (school code + PIN).
      </p>

      <div className="mt-6 overflow-x-auto rounded-xl border border-[var(--line)] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--surface)]">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Role</th>
              <th className="px-4 py-2">Login code</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id} className="border-b border-[var(--line)]/60">
                <td className="px-4 py-2 font-medium">{p.display_name}</td>
                <td className="px-4 py-2 capitalize">{p.role}</td>
                <td className="px-4 py-2 tracking-widest">
                  {p.login_code || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <form
          onSubmit={createTeacher}
          className="space-y-3 rounded-2xl border border-[var(--line)] bg-white/80 p-4"
        >
          <h2 className="font-semibold">Add teacher</h2>
          <input
            required
            placeholder="Display name"
            value={teacherName}
            onChange={(e) => setTeacherName(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={teacherEmail}
            onChange={(e) => setTeacherEmail(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
          />
          <input
            required
            type="password"
            placeholder="Password"
            value={teacherPassword}
            onChange={(e) => setTeacherPassword(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
          />
          <button type="submit" className="btn-primary w-full">
            Create teacher
          </button>
        </form>

        <form
          onSubmit={createStudent}
          className="space-y-3 rounded-2xl border border-[var(--line)] bg-white/80 p-4"
        >
          <h2 className="font-semibold">Add student</h2>
          <input
            required
            placeholder="Display name"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
          />
          <input
            required
            placeholder="Login code (e.g. AVA1)"
            value={loginCode}
            onChange={(e) => setLoginCode(e.target.value.toUpperCase())}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2 tracking-widest"
          />
          <input
            required
            placeholder="PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2 tracking-widest"
            inputMode="numeric"
          />
          <input
            placeholder="Grade (optional)"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
          />
          <button type="submit" className="btn-primary w-full">
            Create student
          </button>
        </form>
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-3 text-sm text-[var(--brand)]">{message}</p>}
    </main>
  );
}
