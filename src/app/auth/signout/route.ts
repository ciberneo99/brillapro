import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { appUrl } from "@/lib/env";

export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // 303 so the browser follows with GET. Theme/language cookies are kept on purpose.
  return NextResponse.redirect(appUrl("/login"), 303);
}
