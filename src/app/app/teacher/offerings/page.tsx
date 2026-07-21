"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Offering, OfferingMeeting, TimeBlock } from "@/lib/types";
import { DAY_NAMES } from "@/lib/types";

type OfferingWithMeetings = Offering & { meetings: OfferingMeeting[] };

export default function OfferingsPage() {
  const [offerings, setOfferings] = useState<OfferingWithMeetings[]>([]);
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [activeDays, setActiveDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [type, setType] = useState<"class" | "study_hour">("class");
  const [capacity, setCapacity] = useState(12);
  const [meetingDays, setMeetingDays] = useState<number[]>([1, 3, 5]);
  const [meetingBlock, setMeetingBlock] = useState<string>("");

  async function load() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);
    const { data: profile } = await supabase
      .from("profiles")
      .select("school_id, role")
      .eq("id", user.id)
      .single();
    if (!profile) return;
    setSchoolId(profile.school_id);

    const { data: school } = await supabase
      .from("schools")
      .select("active_days")
      .eq("id", profile.school_id)
      .single();
    if (school?.active_days) setActiveDays(school.active_days);

    const { data: tb } = await supabase
      .from("time_blocks")
      .select("*")
      .eq("school_id", profile.school_id)
      .order("sort_order");
    setBlocks((tb as TimeBlock[]) || []);
    if (tb?.[0] && !meetingBlock) setMeetingBlock(tb[0].id);

    let q = supabase
      .from("offerings")
      .select("*")
      .eq("school_id", profile.school_id)
      .order("title");
    if (profile.role === "teacher") {
      q = q.eq("teacher_id", user.id);
    }
    const { data: offs } = await q;
    const ids = (offs || []).map((o) => o.id);
    const { data: meetings } = ids.length
      ? await supabase
          .from("offering_meetings")
          .select("*")
          .in("offering_id", ids)
      : { data: [] };

    const byOff = new Map<string, OfferingMeeting[]>();
    for (const m of (meetings as OfferingMeeting[]) || []) {
      const list = byOff.get(m.offering_id) || [];
      list.push(m);
      byOff.set(m.offering_id, list);
    }
    setOfferings(
      ((offs as Offering[]) || []).map((o) => ({
        ...o,
        meetings: byOff.get(o.id) || [],
      })),
    );
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createOffering(e: React.FormEvent) {
    e.preventDefault();
    if (!schoolId || !userId || !meetingBlock || meetingDays.length === 0) {
      setError("Pick at least one day and a block");
      return;
    }
    setError(null);
    const supabase = createClient();
    const { data: created, error: err } = await supabase
      .from("offerings")
      .insert({
        school_id: schoolId,
        teacher_id: userId,
        title,
        type,
        capacity,
      })
      .select("*")
      .single();
    if (err || !created) {
      setError(err?.message || "Failed");
      return;
    }
    const rows = meetingDays.map((d) => ({
      offering_id: created.id,
      day_of_week: d,
      time_block_id: meetingBlock,
    }));
    const { error: mErr } = await supabase.from("offering_meetings").insert(rows);
    if (mErr) {
      setError(mErr.message);
      return;
    }
    setTitle("");
    await load();
  }

  async function deactivate(id: string) {
    const supabase = createClient();
    await supabase.from("offerings").update({ active: false }).eq("id", id);
    await load();
  }

  const blockLabel = (id: string) =>
    blocks.find((b) => b.id === id)?.label || id.slice(0, 6);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 md:px-8">
      <h1 className="font-display text-3xl">Offerings</h1>
      <p className="mt-1 text-[var(--muted)]">
        Classes and study hours. Each meeting is one day × one block. Mix days
        for patterns like MWF or Mon/Fri at different times (create separate
        offerings or add meetings carefully — MVP uses one block for selected
        days).
      </p>

      <ul className="mt-6 space-y-3">
        {offerings.map((o) => (
          <li
            key={o.id}
            className="rounded-xl border border-[var(--line)] bg-white px-4 py-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {o.title}{" "}
                  <span className="text-sm font-normal text-[var(--muted)]">
                    · {o.type === "study_hour" ? "Study hour" : "Class"} ·{" "}
                    {o.capacity}/block
                    {!o.active && " · inactive"}
                  </span>
                </p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {o.meetings
                    .map(
                      (m) =>
                        `${DAY_NAMES[m.day_of_week]} ${blockLabel(m.time_block_id)}`,
                    )
                    .join(" · ") || "No meetings"}
                </p>
              </div>
              {o.active && (
                <button
                  type="button"
                  className="text-sm text-red-600 hover:underline"
                  onClick={() => deactivate(o.id)}
                >
                  Deactivate
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <form
        onSubmit={createOffering}
        className="mt-8 space-y-3 rounded-2xl border border-[var(--line)] bg-white/80 p-4"
      >
        <h2 className="font-semibold">New offering</h2>
        <input
          required
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
        />
        <div className="flex flex-wrap gap-3">
          <label className="text-sm">
            Type{" "}
            <select
              value={type}
              onChange={(e) =>
                setType(e.target.value as "class" | "study_hour")
              }
              className="ml-1 rounded-lg border border-[var(--line)] px-2 py-1"
            >
              <option value="class">Class</option>
              <option value="study_hour">Study hour</option>
            </select>
          </label>
          <label className="text-sm">
            Seats / block{" "}
            <input
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="ml-1 w-20 rounded-lg border border-[var(--line)] px-2 py-1"
              title="Capacity applies to each meeting time separately"
            />
          </label>
          <label className="text-sm">
            Block{" "}
            <select
              value={meetingBlock}
              onChange={(e) => setMeetingBlock(e.target.value)}
              className="ml-1 rounded-lg border border-[var(--line)] px-2 py-1"
            >
              {blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label} ({b.start_time.slice(0, 5)})
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {activeDays.map((d) => (
            <label key={d} className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={meetingDays.includes(d)}
                onChange={(e) => {
                  if (e.target.checked) {
                    setMeetingDays([...meetingDays, d].sort());
                  } else {
                    setMeetingDays(meetingDays.filter((x) => x !== d));
                  }
                }}
              />
              {DAY_NAMES[d]}
            </label>
          ))}
        </div>
        <p className="text-xs text-[var(--muted)]">
          Tip: for Monday at one block and Friday at another, create two
          offerings or add a second meeting after create (future). For MVP,
          selected days share one block — use two offerings for mixed times.
        </p>
        <button type="submit" className="btn-primary">
          Create offering
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </main>
  );
}
