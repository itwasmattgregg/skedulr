"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Offering, SchedulingRule } from "@/lib/types";

export default function RulesPage() {
  const [rules, setRules] = useState<SchedulingRule[]>([]);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // max study form
  const [scope, setScope] = useState<"day" | "week">("week");
  const [max, setMax] = useState(2);

  // min from set
  const [minCount, setMinCount] = useState(1);
  const [selectedOfferings, setSelectedOfferings] = useState<string[]>([]);
  const [ruleLabel, setRuleLabel] = useState("");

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
    const [{ data: r }, { data: o }] = await Promise.all([
      supabase
        .from("scheduling_rules")
        .select("*")
        .eq("school_id", profile.school_id)
        .order("created_at"),
      supabase
        .from("offerings")
        .select("*")
        .eq("school_id", profile.school_id)
        .eq("active", true)
        .eq("type", "class"),
    ]);
    setRules((r as SchedulingRule[]) || []);
    setOfferings((o as Offering[]) || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function addMaxStudy(e: React.FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    const supabase = createClient();
    const { error: err } = await supabase.from("scheduling_rules").insert({
      school_id: schoolId,
      rule: { type: "max_study_hours", scope, max },
    });
    if (err) setError(err.message);
    await load();
  }

  async function addMinFromSet(e: React.FormEvent) {
    e.preventDefault();
    if (!schoolId || selectedOfferings.length === 0) return;
    const supabase = createClient();
    const { error: err } = await supabase.from("scheduling_rules").insert({
      school_id: schoolId,
      rule: {
        type: "min_from_set",
        offering_ids: selectedOfferings,
        min: minCount,
        label: ruleLabel || undefined,
      },
    });
    if (err) setError(err.message);
    setSelectedOfferings([]);
    setRuleLabel("");
    await load();
  }

  async function toggleActive(id: string, active: boolean) {
    const supabase = createClient();
    await supabase
      .from("scheduling_rules")
      .update({ active: !active })
      .eq("id", id);
    await load();
  }

  async function removeRule(id: string) {
    const supabase = createClient();
    await supabase.from("scheduling_rules").delete().eq("id", id);
    await load();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 md:px-8">
      <h1 className="font-display text-3xl">Scheduling rules</h1>
      <p className="mt-1 text-[var(--muted)]">
        Caps on study hours and mandatory minimums across class sets.
      </p>

      <ul className="mt-6 space-y-2">
        {rules.map((r) => (
          <li
            key={r.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-[var(--line)] bg-white px-4 py-3"
          >
            <div>
              <p className="font-mono text-xs text-[var(--muted)]">
                {r.active ? "active" : "inactive"}
              </p>
              <pre className="mt-1 overflow-x-auto text-sm whitespace-pre-wrap">
                {JSON.stringify(r.rule, null, 2)}
              </pre>
            </div>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                className="text-sm text-[var(--brand)] hover:underline"
                onClick={() => toggleActive(r.id, r.active)}
              >
                {r.active ? "Disable" : "Enable"}
              </button>
              <button
                type="button"
                className="text-sm text-red-600 hover:underline"
                onClick={() => removeRule(r.id)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form
        onSubmit={addMaxStudy}
        className="mt-8 space-y-3 rounded-2xl border border-[var(--line)] bg-white/80 p-4"
      >
        <h2 className="font-semibold">Max study hours</h2>
        <div className="flex flex-wrap gap-3">
          <label className="text-sm">
            Scope{" "}
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as "day" | "week")}
              className="ml-1 rounded-lg border border-[var(--line)] px-2 py-1"
            >
              <option value="day">Per day</option>
              <option value="week">Per week</option>
            </select>
          </label>
          <label className="text-sm">
            Max{" "}
            <input
              type="number"
              min={0}
              value={max}
              onChange={(e) => setMax(Number(e.target.value))}
              className="ml-1 w-16 rounded-lg border border-[var(--line)] px-2 py-1"
            />
          </label>
          <button type="submit" className="btn-primary text-sm">
            Add rule
          </button>
        </div>
      </form>

      <form
        onSubmit={addMinFromSet}
        className="mt-4 space-y-3 rounded-2xl border border-[var(--line)] bg-white/80 p-4"
      >
        <h2 className="font-semibold">Minimum from class set</h2>
        <label className="block text-sm">
          Label (optional)
          <input
            value={ruleLabel}
            onChange={(e) => setRuleLabel(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"
            placeholder="At least 1 science"
          />
        </label>
        <label className="text-sm">
          Min count{" "}
          <input
            type="number"
            min={1}
            value={minCount}
            onChange={(e) => setMinCount(Number(e.target.value))}
            className="ml-1 w-16 rounded-lg border border-[var(--line)] px-2 py-1"
          />
        </label>
        <div className="max-h-48 space-y-1 overflow-y-auto text-sm">
          {offerings.map((o) => (
            <label key={o.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedOfferings.includes(o.id)}
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedOfferings([...selectedOfferings, o.id]);
                  } else {
                    setSelectedOfferings(
                      selectedOfferings.filter((id) => id !== o.id),
                    );
                  }
                }}
              />
              {o.title}
            </label>
          ))}
        </div>
        <button type="submit" className="btn-primary text-sm">
          Add minimum rule
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </main>
  );
}
