import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      {
        error:
          "SUPABASE_SERVICE_ROLE_KEY is not set. Add it to .env.local to create people (demo users come from seed).",
      },
      { status: 503 },
    );
  }

  const body = await request.json();
  const kind = body.kind as "student" | "teacher";
  const displayName = String(body.displayName || "").trim();
  const admin = createServiceClient();

  if (kind === "teacher") {
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "").trim();
    if (!email || !password || !displayName) {
      return NextResponse.json(
        { error: "Name, email, and password required" },
        { status: 400 },
      );
    }
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !created.user) {
      return NextResponse.json(
        { error: error?.message || "Create failed" },
        { status: 400 },
      );
    }
    const { error: pErr } = await admin.from("profiles").insert({
      id: created.user.id,
      school_id: profile.school_id,
      role: "teacher",
      display_name: displayName,
    });
    if (pErr) {
      return NextResponse.json({ error: pErr.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, id: created.user.id });
  }

  if (kind === "student") {
    const loginCode = String(body.loginCode || "")
      .trim()
      .toUpperCase();
    const pin = String(body.pin || "").trim();
    const grade = body.grade ? String(body.grade) : null;
    if (!loginCode || !pin || !displayName) {
      return NextResponse.json(
        { error: "Name, login code, and PIN required" },
        { status: 400 },
      );
    }

    const { data: school } = await admin
      .from("schools")
      .select("school_code")
      .eq("id", profile.school_id)
      .single();

    const email = `${loginCode.toLowerCase()}@${(school?.school_code || "school").toLowerCase()}.skedulr.local`;
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password: pin,
      email_confirm: true,
    });
    if (error || !created.user) {
      return NextResponse.json(
        { error: error?.message || "Create failed" },
        { status: 400 },
      );
    }

    const pinHash = await bcrypt.hash(pin, 10);
    const { error: pErr } = await admin.from("profiles").insert({
      id: created.user.id,
      school_id: profile.school_id,
      role: "student",
      display_name: displayName,
    });
    if (pErr) {
      return NextResponse.json({ error: pErr.message }, { status: 400 });
    }
    const { error: sErr } = await admin.from("students").insert({
      profile_id: created.user.id,
      school_id: profile.school_id,
      login_code: loginCode,
      pin_hash: pinHash,
      grade,
    });
    if (sErr) {
      return NextResponse.json({ error: sErr.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, id: created.user.id });
  }

  return NextResponse.json({ error: "Unknown kind" }, { status: 400 });
}
