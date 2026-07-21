"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Enrollment, Offering, SchedulingWeek } from "@/lib/types";

export default function RosterPage() {
  const [week, setWeek] = useState<SchedulingWeek | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [uniqueByOffering, setUniqueByOffering] = useState<
    Record<string, number>
  >({});
  const [peakByOffering, setPeakByOffering] = useState<Record<string, number>>(
    {},
  );
  const [selected, setSelected] = useState<string>("");
  const [names, setNames] = useState<string[]>([]);

  useEffect(() => {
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
      if (!profile) return;

      const { data: w } = await supabase
        .from("scheduling_weeks")
        .select("*")
        .eq("school_id", profile.school_id)
        .eq("status", "open")
        .maybeSingle();
      setWeek((w as SchedulingWeek) || null);

      let q = supabase
        .from("offerings")
        .select("*")
        .eq("school_id", profile.school_id)
        .eq("active", true);
      if (profile.role === "teacher") q = q.eq("teacher_id", user.id);
      const { data: offs } = await q;
      setOfferings((offs as Offering[]) || []);
      if (offs?.[0]) setSelected(offs[0].id);

      if (w) {
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("offering_id, student_id, day_of_week, time_block_id")
          .eq("week_id", w.id);

        const uniqueStudents: Record<string, Set<string>> = {};
        const slotCounts: Record<string, Record<string, number>> = {};

        for (const e of (enrollments as Pick<
          Enrollment,
          "offering_id" | "student_id" | "day_of_week" | "time_block_id"
        >[]) || []) {
          if (!uniqueStudents[e.offering_id]) {
            uniqueStudents[e.offering_id] = new Set();
          }
          uniqueStudents[e.offering_id].add(e.student_id);

          const slot = `${e.day_of_week}:${e.time_block_id}`;
          if (!slotCounts[e.offering_id]) slotCounts[e.offering_id] = {};
          slotCounts[e.offering_id][slot] =
            (slotCounts[e.offering_id][slot] || 0) + 1;
        }

        const unique: Record<string, number> = {};
        const peak: Record<string, number> = {};
        for (const [offeringId, students] of Object.entries(uniqueStudents)) {
          unique[offeringId] = students.size;
        }
        for (const [offeringId, slots] of Object.entries(slotCounts)) {
          peak[offeringId] = Math.max(0, ...Object.values(slots));
        }
        setUniqueByOffering(unique);
        setPeakByOffering(peak);
      }
    }
    load();
  }, []);

  useEffect(() => {
    async function loadRoster() {
      if (!week || !selected) {
        setNames([]);
        return;
      }
      const supabase = createClient();
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id")
        .eq("week_id", week.id)
        .eq("offering_id", selected);
      const studentIds = [
        ...new Set((enrollments || []).map((e) => e.student_id)),
      ];
      if (studentIds.length === 0) {
        setNames([]);
        return;
      }
      const { data: students } = await supabase
        .from("students")
        .select("id, profile_id")
        .in("id", studentIds);
      const profileIds = (students || []).map((s) => s.profile_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", profileIds);
      setNames((profiles || []).map((p) => p.display_name).sort());
    }
    loadRoster();
  }, [week, selected]);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 md:px-8">
      <h1 className="font-display text-3xl">Roster</h1>
      <p className="mt-1 text-[var(--muted)]">
        {week
          ? `Open week of ${week.week_start}`
          : "No open scheduling week"}
      </p>

      <label className="mt-6 block text-sm">
        Offering
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"
        >
          {offerings.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title} · {uniqueByOffering[o.id] || 0} students · peak{" "}
              {peakByOffering[o.id] || 0}/{o.capacity} per block
            </option>
          ))}
        </select>
      </label>

      <ul className="mt-4 space-y-1">
        {names.map((n) => (
          <li
            key={n}
            className="rounded-lg border border-[var(--line)] bg-white px-3 py-2"
          >
            {n}
          </li>
        ))}
        {names.length === 0 && (
          <li className="text-sm text-[var(--muted)]">No students yet</li>
        )}
      </ul>
    </main>
  );
}
