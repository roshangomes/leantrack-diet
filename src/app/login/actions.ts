"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getServerSupabaseEnv } from "@/lib/supabase/server";

export async function loginWithPassword(formData: FormData) {
  const env = getServerSupabaseEnv();
  if (!env.isConfigured) {
    redirect("/login?error=Supabase+is+not+configured+yet.");
  }

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect("/login?error=Please+enter+both+email+and+password.");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function signupWithPassword(formData: FormData) {
  const env = getServerSupabaseEnv();
  if (!env.isConfigured) {
    redirect("/login?error=Supabase+is+not+configured+yet.");
  }

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || password.length < 6) {
    redirect(
      "/login?error=Enter+a+valid+email+and+password+(at+least+6+characters)."
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/");
  }

  redirect(
    "/login?message=Account+created!+Check+your+email+to+confirm+before+signing+in."
  );
}
