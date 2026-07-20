"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { SchedulingWeek } from "@/lib/types";

function mondayOf(d: Date) {
  const x = new Date(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  return x.toISOString().slice(0, 10);
}

export default function WeeksPage() {
  const [weeks, setWeeks] = useState<SchedulingWeek[]>([]);
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState(mondayOf(new Date()));
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data: profile } = await supabase
      .from("profiles")
      .select("school_id, role")
      .eq("id", user.id)
      .single();
    if (!profile || profile.role !== "admin") {
      setError("Admin only");
      return;
    }
    setSchoolId(profile.school_id);
    const { data } = await supabase
      .from("scheduling_weeks")
      .select("*")
      .eq("school_id", profile.school_id)
      .order("week_start", { ascending: false });
    setWeeks((data as SchedulingWeek[]) || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createWeek(e: React.FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    const supabase = createClient();
    const { error: err } = await supabase.from("scheduling_weeks").insert({
      school_id: schoolId,
      week_start: weekStart,
      status: "draft",
    });
    if (err) setError(err.message);
    else await load();
  }

  async function setStatus(id: string, status: "draft" | "open" | "closed") {
    const supabase = createClient();
    if (status === "open") {
      // Close other open weeks first for this school
      if (schoolId) {
        await supabase
          .from("scheduling_weeks")
          .update({ status: "closed" })
          .eq("school_id", schoolId)
          .eq("status", "open");
      }
    }
    const { error: err } = await supabase
      .from("scheduling_weeks")
      .update({ status })
      .eq("id", id);
    if (err) setError(err.message);
    await load();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 md:px-8">
      <h1 className="font-display text-3xl">Scheduling weeks</h1>
      <p className="mt-1 text-[var(--muted)]">
        Open a week so students can claim seats. Only one week should be open at
        a time.
      </p>

      <form
        onSubmit={createWeek}
        className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-[var(--line)] bg-white/80 p-4"
      >
        <label className="flex flex-col gap-1 text-sm">
          Week start (Monday)
          <input
            type="date"
            required
            value={weekStart}
            onChange={(e) => setWeekStart(e.target.value)}
            className="rounded-lg border border-[var(--line)] px-3 py-2"
          />
        </label>
        <button type="submit" className="btn-primary">
          Create draft week
        </button>
      </form>

      <ul className="mt-6 space-y-3">
        {weeks.map((w) => (
          <li
            key={w.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-white px-4 py-3"
          >
            <div>
              <p className="font-semibold">Week of {w.week_start}</p>
              <p className="text-sm capitalize text-[var(--muted)]">
                {w.status}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {w.status !== "open" && (
                <button
                  type="button"
                  className="btn-primary text-sm"
                  onClick={() => setStatus(w.id, "open")}
                >
                  Open
                </button>
              )}
              {w.status === "open" && (
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => setStatus(w.id, "closed")}
                >
                  Close
                </button>
              )}
              {w.status === "closed" && (
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => setStatus(w.id, "draft")}
                >
                  Re-draft
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </main>
  );
}
