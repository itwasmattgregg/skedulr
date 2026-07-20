// Supabase Edge Function alternative for student login (production path).
// MVP uses Next.js /api/auth/student-login; deploy this when moving auth off the app server.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as bcrypt from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const { schoolCode, loginCode, pin } = await req.json();
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const code = String(schoolCode || "").trim().toUpperCase();
    const login = String(loginCode || "").trim().toUpperCase();

    const { data: school } = await admin
      .from("schools")
      .select("id")
      .eq("school_code", code)
      .maybeSingle();
    if (!school) {
      return new Response(JSON.stringify({ error: "School not found" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const { data: student } = await admin
      .from("students")
      .select("profile_id, pin_hash")
      .eq("school_id", school.id)
      .eq("login_code", login)
      .maybeSingle();

    if (!student || !(await bcrypt.compare(String(pin), student.pin_hash))) {
      return new Response(JSON.stringify({ error: "Invalid login" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const { data: link, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: (
        await admin.auth.admin.getUserById(student.profile_id)
      ).data.user?.email!,
    });

    if (error) throw error;

    return new Response(JSON.stringify({ ok: true, link }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
