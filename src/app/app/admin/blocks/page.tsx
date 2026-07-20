"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { TimeBlock } from "@/lib/types";

export default function BlocksPage() {
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
      .from("time_blocks")
      .select("*")
      .eq("school_id", profile.school_id)
      .order("sort_order");
    setBlocks((data as TimeBlock[]) || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function addBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    setError(null);
    const supabase = createClient();
    const nextOrder =
      blocks.length === 0
        ? 1
        : Math.max(...blocks.map((b) => b.sort_order)) + 1;
    const { error: insertError } = await supabase.from("time_blocks").insert({
      school_id: schoolId,
      sort_order: nextOrder,
      label,
      start_time: start.length === 5 ? `${start}:00` : start,
      end_time: end.length === 5 ? `${end}:00` : end,
    });
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setLabel("");
    setMessage("Block added");
    await load();
  }

  async function removeBlock(id: string) {
    const supabase = createClient();
    await supabase.from("time_blocks").delete().eq("id", id);
    await load();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 md:px-8">
      <h1 className="font-display text-3xl">Time blocks</h1>
      <p className="mt-1 text-[var(--muted)]">
        Each school day is divided into these blocks. Classes occupy exactly one
        block.
      </p>

      <ul className="mt-6 space-y-2">
        {blocks.map((b) => (
          <li
            key={b.id}
            className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-white px-4 py-3"
          >
            <div>
              <p className="font-semibold">
                {b.sort_order}. {b.label}
              </p>
              <p className="text-sm text-[var(--muted)]">
                {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeBlock(b.id)}
              className="text-sm text-red-600 hover:underline"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <form
        onSubmit={addBlock}
        className="mt-8 grid gap-3 rounded-2xl border border-[var(--line)] bg-white/80 p-4 sm:grid-cols-2"
      >
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          Label
          <input
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Block 1"
            className="rounded-lg border border-[var(--line)] px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Start
          <input
            type="time"
            required
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="rounded-lg border border-[var(--line)] px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          End
          <input
            type="time"
            required
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="rounded-lg border border-[var(--line)] px-3 py-2"
          />
        </label>
        <button type="submit" className="btn-primary sm:col-span-2">
          Add block
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-3 text-sm text-[var(--brand)]">{message}</p>}
    </main>
  );
}
