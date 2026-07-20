import { redirect } from "next/navigation";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AppHomePage() {
  const profile = await requireProfile();
  if (profile.role === "student") redirect("/app/schedule");

  const supabase = await createClient();
  const { data: school } = await supabase
    .from("schools")
    .select("*")
    .eq("id", profile.school_id)
    .single();

  const { data: openWeek } = await supabase
    .from("scheduling_weeks")
    .select("*")
    .eq("school_id", profile.school_id)
    .eq("status", "open")
    .maybeSingle();

  const { count: offeringCount } = await supabase
    .from("offerings")
    .select("*", { count: "exact", head: true })
    .eq("school_id", profile.school_id)
    .eq("active", true);

  const { count: studentCount } = await supabase
    .from("students")
    .select("*", { count: "exact", head: true })
    .eq("school_id", profile.school_id);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 md:px-8">
      <h1 className="font-display text-3xl text-[var(--ink)]">
        {school?.name ?? "Your school"}
      </h1>
      <p className="mt-1 text-[var(--muted)]">
        School code{" "}
        <span className="font-semibold tracking-widest text-[var(--brand)]">
          {school?.school_code}
        </span>
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat label="Active offerings" value={String(offeringCount ?? 0)} />
        <Stat label="Students" value={String(studentCount ?? 0)} />
        <Stat
          label="Scheduling week"
          value={
            openWeek
              ? `Open · ${openWeek.week_start}`
              : "None open"
          }
        />
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        {profile.role === "admin" && (
          <>
            <Link className="btn-primary" href="/app/admin/weeks">
              Manage weeks
            </Link>
            <Link className="btn-secondary" href="/app/admin/people">
              Manage people
            </Link>
            <Link className="btn-secondary" href="/app/admin/blocks">
              Time blocks
            </Link>
          </>
        )}
        <Link className="btn-secondary" href="/app/teacher/offerings">
          {profile.role === "admin" ? "All offerings" : "My offerings"}
        </Link>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-white/80 px-5 py-4">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{value}</p>
    </div>
  );
}
