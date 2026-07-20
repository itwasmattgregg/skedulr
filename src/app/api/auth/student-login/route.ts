import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createBrowserish } from "@supabase/supabase-js";

/**
 * Student login: school code + login code + PIN.
 * Auth users use deterministic emails `{login}@{school}.skedulr.local`
 * with the PIN as their password (set at seed / create time).
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const schoolCode = String(body.schoolCode || "")
      .trim()
      .toUpperCase();
    const loginCode = String(body.loginCode || "")
      .trim()
      .toUpperCase();
    const pin = String(body.pin || "").trim();

    if (!schoolCode || !loginCode || !pin) {
      return NextResponse.json(
        { error: "School code, login code, and PIN are required" },
        { status: 400 },
      );
    }

    // Public lookup with anon client (RLS blocks schools for anon — use a
    // dedicated RPC or service. For MVP, use a lightweight open check via
    // sign-in attempt after constructing the email.)
    const email = `${loginCode.toLowerCase()}@${schoolCode.toLowerCase()}.skedulr.local`;

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: pin,
    });

    if (error || !data.session) {
      // Fallback: verify school exists for clearer errors using anon REST
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
      const probe = createBrowserish(url, anon);
      const { data: school } = await probe
        .from("schools")
        .select("id")
        .eq("school_code", schoolCode)
        .maybeSingle();

      // schools are RLS-protected; probe may fail — generic error is fine
      void school;
      return NextResponse.json(
        { error: "Invalid school code, student code, or PIN" },
        { status: 401 },
      );
    }

    // Confirm role is student
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, school_id")
      .eq("id", data.user!.id)
      .single();

    if (!profile || profile.role !== "student") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Not a student account" },
        { status: 403 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
