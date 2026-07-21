"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  DAY_NAMES,
  type Enrollment,
  type Offering,
  type OfferingMeeting,
  type SchedulingRule,
  type SchedulingWeek,
  type TimeBlock,
} from "@/lib/types";
import {
  evaluateMinFromSet,
  wouldViolateStudyMax,
} from "@/lib/rules";

type SlotKey = string;
function slotKey(day: number, blockId: string): SlotKey {
  return `${day}:${blockId}`;
}

/** Seat pool key: capacity applies per offering meeting (day + block), not week-wide. */
function seatPoolKey(offeringId: string, day: number, blockId: string): string {
  return `${offeringId}:${day}:${blockId}`;
}

type ClaimResult = {
  enrollment: Enrollment;
  seats_taken: number;
  capacity: number;
  previous_offering_id: string | null;
  unchanged?: boolean;
};

function applyEnrollmentChange(
  list: Enrollment[],
  payload: RealtimePostgresChangesPayload<Enrollment>,
): Enrollment[] {
  const next = [...list];
  if (payload.eventType === "INSERT" && payload.new) {
    const row = payload.new as Enrollment;
    if (!next.some((e) => e.id === row.id)) next.push(row);
    return next;
  }
  if (payload.eventType === "UPDATE" && payload.new) {
    const row = payload.new as Enrollment;
    const idx = next.findIndex((e) => e.id === row.id);
    if (idx >= 0) next[idx] = row;
    else next.push(row);
    return next;
  }
  if (payload.eventType === "DELETE" && payload.old) {
    const old = payload.old as Enrollment;
    return next.filter((e) => e.id !== old.id);
  }
  return list;
}

function friendlyClaimError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("full")) return "That class just filled up — pick another.";
  if (m.includes("study hour")) return message;
  if (m.includes("not open")) return "Scheduling just closed for this week.";
  return message;
}

export function WeekGrid() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [schoolName, setSchoolName] = useState("");
  const [activeDays, setActiveDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [week, setWeek] = useState<SchedulingWeek | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [meetings, setMeetings] = useState<OfferingMeeting[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [allEnrollments, setAllEnrollments] = useState<Enrollment[]>([]);
  const [rules, setRules] = useState<SchedulingRule[]>([]);
  const [picker, setPicker] = useState<{
    day: number;
    blockId: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [pulseSeatKey, setPulseSeatKey] = useState<string | null>(null);

  const studentIdRef = useRef<string | null>(null);
  const weekIdRef = useRef<string | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    studentIdRef.current = studentId;
  }, [studentId]);
  useEffect(() => {
    weekIdRef.current = week?.id ?? null;
  }, [week]);

  const offeringsById = useMemo(() => {
    const m = new Map<string, Offering>();
    for (const o of offerings) m.set(o.id, o);
    return m;
  }, [offerings]);

  const myBySlot = useMemo(() => {
    const m = new Map<SlotKey, Enrollment>();
    for (const e of enrollments) {
      m.set(slotKey(e.day_of_week, e.time_block_id), e);
    }
    return m;
  }, [enrollments]);

  const seatCounts = useMemo(() => {
    const c = new Map<string, number>();
    for (const e of allEnrollments) {
      const k = seatPoolKey(e.offering_id, e.day_of_week, e.time_block_id);
      c.set(k, (c.get(k) || 0) + 1);
    }
    return c;
  }, [allEnrollments]);

  const refreshEnrollments = useCallback(async () => {
    const wId = weekIdRef.current;
    const sId = studentIdRef.current;
    if (!wId || !sId) return;
    const [{ data: mine }, { data: all }] = await Promise.all([
      supabase
        .from("enrollments")
        .select("*")
        .eq("week_id", wId)
        .eq("student_id", sId),
      supabase.from("enrollments").select("*").eq("week_id", wId),
    ]);
    setEnrollments((mine as Enrollment[]) || []);
    setAllEnrollments((all as Enrollment[]) || []);
  }, [supabase]);

  const scheduleReconcile = useCallback(() => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    // Debounce storm of concurrent claims into one lightweight reconcile
    syncTimer.current = setTimeout(() => {
      refreshEnrollments().catch(() => undefined);
    }, 350);
  }, [refreshEnrollments]);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not signed in");
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("school_id, display_name, role")
      .eq("id", user.id)
      .single();
    if (!profile || profile.role !== "student") {
      setError("Student account required");
      setLoading(false);
      return;
    }

    const { data: student } = await supabase
      .from("students")
      .select("id")
      .eq("profile_id", user.id)
      .single();
    if (!student) {
      setError("Student record missing");
      setLoading(false);
      return;
    }
    setStudentId(student.id);
    studentIdRef.current = student.id;

    const { data: school } = await supabase
      .from("schools")
      .select("name, active_days")
      .eq("id", profile.school_id)
      .single();
    setSchoolName(school?.name || "");
    if (school?.active_days) setActiveDays(school.active_days);

    const [{ data: tb }, { data: w }, { data: offs }, { data: r }] =
      await Promise.all([
        supabase
          .from("time_blocks")
          .select("*")
          .eq("school_id", profile.school_id)
          .order("sort_order"),
        supabase
          .from("scheduling_weeks")
          .select("*")
          .eq("school_id", profile.school_id)
          .eq("status", "open")
          .maybeSingle(),
        supabase
          .from("offerings")
          .select("*")
          .eq("school_id", profile.school_id)
          .eq("active", true),
        supabase
          .from("scheduling_rules")
          .select("*")
          .eq("school_id", profile.school_id)
          .eq("active", true),
      ]);

    setBlocks((tb as TimeBlock[]) || []);
    setWeek((w as SchedulingWeek) || null);
    weekIdRef.current = w?.id ?? null;
    setOfferings((offs as Offering[]) || []);
    setRules((r as SchedulingRule[]) || []);

    const offIds = (offs || []).map((o) => o.id);
    if (offIds.length) {
      const { data: meets } = await supabase
        .from("offering_meetings")
        .select("*")
        .in("offering_id", offIds);
      setMeetings((meets as OfferingMeeting[]) || []);
    } else {
      setMeetings([]);
    }

    if (w) {
      const [{ data: mine }, { data: all }] = await Promise.all([
        supabase
          .from("enrollments")
          .select("*")
          .eq("week_id", w.id)
          .eq("student_id", student.id),
        supabase.from("enrollments").select("*").eq("week_id", w.id),
      ]);
      setEnrollments((mine as Enrollment[]) || []);
      setAllEnrollments((all as Enrollment[]) || []);
    } else {
      setEnrollments([]);
      setAllEnrollments([]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime: patch locally immediately, reconcile shortly after
  useEffect(() => {
    if (!week) return;

    const channel = supabase
      .channel(`enrollments-live:${week.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "enrollments",
          filter: `week_id=eq.${week.id}`,
        },
        (payload) => {
          const typed =
            payload as RealtimePostgresChangesPayload<Enrollment>;
          const newRow = typed.new as Enrollment | undefined;
          const oldRow = typed.old as Enrollment | undefined;

          setAllEnrollments((prev) => applyEnrollmentChange(prev, typed));

          const sid = studentIdRef.current;
          if (sid) {
            const touchesMe =
              newRow?.student_id === sid || oldRow?.student_id === sid;
            if (touchesMe) {
              setEnrollments((prev) => applyEnrollmentChange(prev, typed));
            }
          }

          const pulseRow = newRow || oldRow;
          if (pulseRow?.offering_id) {
            const key = seatPoolKey(
              pulseRow.offering_id,
              pulseRow.day_of_week,
              pulseRow.time_block_id,
            );
            setPulseSeatKey(key);
            window.setTimeout(() => setPulseSeatKey(null), 600);
          }

          scheduleReconcile();
        },
      )
      .subscribe((status) => {
        setLive(status === "SUBSCRIBED");
      });

    return () => {
      if (syncTimer.current) clearTimeout(syncTimer.current);
      supabase.removeChannel(channel);
      setLive(false);
    };
  }, [week, supabase, scheduleReconcile]);

  const optionsForSlot = useCallback(
    (day: number, blockId: string) => {
      const meetingOfferingIds = new Set(
        meetings
          .filter((m) => m.day_of_week === day && m.time_block_id === blockId)
          .map((m) => m.offering_id),
      );
      return offerings
        .filter((o) => meetingOfferingIds.has(o.id))
        .slice()
        .sort((a, b) => {
          const aTaken = seatCounts.get(seatPoolKey(a.id, day, blockId)) || 0;
          const bTaken = seatCounts.get(seatPoolKey(b.id, day, blockId)) || 0;
          const aFull = aTaken >= a.capacity ? 1 : 0;
          const bFull = bTaken >= b.capacity ? 1 : 0;
          if (aFull !== bFull) return aFull - bFull;
          return b.capacity - bTaken - (a.capacity - aTaken);
        });
    },
    [meetings, offerings, seatCounts],
  );

  async function claim(day: number, blockId: string, offeringId: string) {
    if (!week || week.status !== "open" || !studentId) return;
    const offering = offeringsById.get(offeringId);
    if (!offering) return;

    const taken =
      seatCounts.get(seatPoolKey(offeringId, day, blockId)) || 0;
    const current =
      myBySlot.get(slotKey(day, blockId))?.offering_id === offeringId;
    if (taken >= offering.capacity && !current) {
      setError("That class just filled up — pick another.");
      return;
    }

    const violation = wouldViolateStudyMax(
      rules,
      enrollments,
      offeringsById,
      day,
      blockId,
      offering,
    );
    if (violation) {
      setError(violation);
      return;
    }

    setBusy(true);
    setClaimingId(offeringId);
    setError(null);

    const { data, error: rpcError } = await supabase.rpc("claim_seat", {
      p_week_id: week.id,
      p_day_of_week: day,
      p_time_block_id: blockId,
      p_offering_id: offeringId,
    });

    setBusy(false);
    setClaimingId(null);

    if (rpcError) {
      setError(friendlyClaimError(rpcError.message));
      // Someone else may have taken the last seat — reconcile now
      await refreshEnrollments();
      return;
    }

    const result = data as ClaimResult;
    const enrollment = result.enrollment;

    // Optimistic local patch from RPC (don't wait for Realtime round-trip)
    setAllEnrollments((prev) => {
      const withoutMineSlot = prev.filter(
        (e) =>
          !(
            e.student_id === studentId &&
            e.day_of_week === day &&
            e.time_block_id === blockId
          ),
      );
      return [...withoutMineSlot, enrollment];
    });
    setEnrollments((prev) => {
      const withoutSlot = prev.filter(
        (e) => !(e.day_of_week === day && e.time_block_id === blockId),
      );
      return [...withoutSlot, enrollment];
    });

    setFlash(`Saved · ${offering.title}`);
    window.setTimeout(() => setFlash(null), 1600);
    setPicker(null);
    scheduleReconcile();
  }

  const minRules = evaluateMinFromSet(rules, enrollments, offeringsById);
  const filled =
    activeDays.length * blocks.length > 0
      ? enrollments.length / (activeDays.length * blocks.length)
      : 0;

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-[var(--muted)]">
        Loading your week…
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)]/80 px-4 py-3 md:px-6">
        <div>
          <p className="font-display text-2xl text-[var(--brand)] md:text-3xl">
            Skedulr
          </p>
          <p className="text-sm text-[var(--muted)]">
            {schoolName}
            {week
              ? ` · Week of ${week.week_start} · ${week.status}`
              : " · No open week"}
            <span
              className={`ml-2 inline-flex items-center gap-1 text-xs ${
                live ? "text-[var(--brand)]" : "text-[var(--muted)]"
              }`}
              title={live ? "Live seat updates on" : "Connecting…"}
            >
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  live ? "bg-[var(--brand)] animate-pulse" : "bg-[var(--line)]"
                }`}
              />
              {live ? "Live" : "Offline"}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div className="min-w-[8rem]">
            <div className="mb-1 flex justify-between text-xs text-[var(--muted)]">
              <span>Filled</span>
              <span>{Math.round(filled * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--line)]">
              <div
                className="h-full rounded-full bg-[var(--brand)] transition-all duration-500"
                style={{ width: `${Math.min(100, filled * 100)}%` }}
              />
            </div>
          </div>
          {minRules.map((m, i) => (
            <span
              key={i}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                m.met
                  ? "bg-[var(--class)] text-[var(--brand-deep)]"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {m.label}: {m.current}/{m.rule.min}
            </span>
          ))}
        </div>
      </div>

      {error && (
        <p className="bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>
      )}
      {flash && (
        <p className="bg-[var(--class)] px-4 py-2 text-sm text-[var(--brand-deep)] transition-opacity">
          {flash}
        </p>
      )}

      {!week ? (
        <div className="flex flex-1 items-center justify-center p-8 text-[var(--muted)]">
          Scheduling is not open yet. Check back when your school opens the
          week.
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-3 md:p-4">
          <div
            className="grid min-w-[720px] gap-2"
            style={{
              gridTemplateColumns: `7rem repeat(${activeDays.length}, minmax(0, 1fr))`,
            }}
          >
            <div />
            {activeDays.map((d) => (
              <div
                key={d}
                className="text-center text-sm font-semibold text-[var(--ink)]"
              >
                {DAY_NAMES[d]}
              </div>
            ))}

            {blocks.map((block) => (
              <div key={block.id} className="contents">
                <div className="flex flex-col justify-center pr-2 text-right text-xs text-[var(--muted)]">
                  <span className="font-semibold text-[var(--ink)]">
                    {block.label}
                  </span>
                  <span>
                    {block.start_time.slice(0, 5)}–{block.end_time.slice(0, 5)}
                  </span>
                </div>
                {activeDays.map((day) => {
                  const mine = myBySlot.get(slotKey(day, block.id));
                  const offering = mine
                    ? offeringsById.get(mine.offering_id)
                    : null;
                  const available = optionsForSlot(day, block.id).filter(
                    (o) =>
                      (seatCounts.get(seatPoolKey(o.id, day, block.id)) ||
                        0) < o.capacity,
                  ).length;
                  const isStudy = offering?.type === "study_hour";
                  const takenHere = offering
                    ? seatCounts.get(
                        seatPoolKey(offering.id, day, block.id),
                      ) || 0
                    : 0;
                  const pulsing =
                    offering &&
                    pulseSeatKey ===
                      seatPoolKey(offering.id, day, block.id);
                  return (
                    <button
                      key={`${day}-${block.id}`}
                      type="button"
                      disabled={week.status !== "open" || busy}
                      onClick={() => setPicker({ day, blockId: block.id })}
                      className={`min-h-[4.5rem] rounded-xl border px-2 py-2 text-left transition hover:scale-[1.01] hover:shadow-md disabled:opacity-70 ${
                        offering
                          ? isStudy
                            ? "border-sky-200 bg-[var(--study)]"
                            : "border-emerald-200 bg-[var(--class)]"
                          : "border-dashed border-[var(--line)] bg-[var(--slot)]"
                      } ${pulsing ? "ring-2 ring-[var(--accent)]" : ""}`}
                    >
                      {offering ? (
                        <>
                          <p className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--ink)]">
                            {offering.title}
                          </p>
                          <p className="mt-1 text-[10px] uppercase tracking-wide text-[var(--muted)] tabular-nums transition-all">
                            {isStudy ? "Study" : "Class"} ·{" "}
                            <span
                              key={`${offering.id}-${day}-${block.id}-${takenHere}`}
                              className="inline-block animate-[fadeUp_0.35s_ease]"
                            >
                              {takenHere}/{offering.capacity}
                            </span>
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-medium text-[var(--muted)]">
                            Choose…
                          </p>
                          <p className="mt-1 text-[10px] text-[var(--muted)]">
                            {available} open
                          </p>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {picker && week && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => !busy && setPicker(null)}
        >
          <div
            className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-xl text-[var(--ink)]">
              {DAY_NAMES[picker.day]} ·{" "}
              {blocks.find((b) => b.id === picker.blockId)?.label}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Seats update live as classmates pick. Changing releases your
              previous seat.
            </p>
            <ul className="mt-4 space-y-2">
              {optionsForSlot(picker.day, picker.blockId).map((o) => {
                const taken =
                  seatCounts.get(
                    seatPoolKey(o.id, picker.day, picker.blockId),
                  ) || 0;
                const full = taken >= o.capacity;
                const seatsLeft = Math.max(0, o.capacity - taken);
                const current =
                  myBySlot.get(slotKey(picker.day, picker.blockId))
                    ?.offering_id === o.id;
                const isClaiming = claimingId === o.id;
                const pulsing =
                  pulseSeatKey ===
                  seatPoolKey(o.id, picker.day, picker.blockId);
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      disabled={busy || (full && !current)}
                      onClick={() =>
                        claim(picker.day, picker.blockId, o.id)
                      }
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition ${
                        current
                          ? "border-[var(--brand)] bg-[var(--class)]"
                          : "border-[var(--line)] hover:border-[var(--brand)]"
                      } ${
                        pulsing ? "ring-2 ring-[var(--accent)]" : ""
                      } disabled:opacity-50`}
                    >
                      <span>
                        <span className="font-semibold">{o.title}</span>
                        <span className="ml-2 text-xs text-[var(--muted)]">
                          {o.type === "study_hour" ? "Study hour" : "Class"}
                          {isClaiming ? " · saving…" : ""}
                        </span>
                      </span>
                      <span
                        className={`text-sm tabular-nums ${
                          full && !current
                            ? "font-semibold text-red-600"
                            : seatsLeft <= 2
                              ? "font-semibold text-amber-700"
                              : "text-[var(--muted)]"
                        }`}
                      >
                        {taken}/{o.capacity}
                        {full && !current
                          ? " full"
                          : seatsLeft <= 2
                            ? ` · ${seatsLeft} left`
                            : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
              {optionsForSlot(picker.day, picker.blockId).length === 0 && (
                <li className="text-sm text-[var(--muted)]">
                  No offerings in this block.
                </li>
              )}
            </ul>
            <button
              type="button"
              className="btn-secondary mt-4 w-full"
              disabled={busy}
              onClick={() => setPicker(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
