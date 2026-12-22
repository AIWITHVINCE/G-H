"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { apiPost } from "@/lib/api-client";
import type { AdminIdentity } from "@/types/api";

const emailSchema = z.string().trim().min(3, "Enter your admin email.").max(320);
const passwordSchema = z.string().min(1, "Enter your password.").max(1024);
const loginSchema = z.object({ email: emailSchema, password: passwordSchema });
type LoginValues = z.infer<typeof loginSchema>;

export function AdminLoginForm() {
  const router = useRouter();
  const [requestError, setRequestError] = useState<string | null>(null);
  const form = useForm<LoginValues>({
    defaultValues: { email: "", password: "" },
    mode: "onBlur",
  });
  const emailRegistration = form.register("email", {
    validate: (value) => {
      const result = emailSchema.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Enter your admin email.";
    },
  });
  const passwordRegistration = form.register("password", {
    validate: (value) => {
      const result = passwordSchema.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Enter your password.";
    },
  });

  const submitLogin = form.handleSubmit(async (values) => {
    setRequestError(null);
    const parsedValues = loginSchema.safeParse(values);
    if (!parsedValues.success) {
      return;
    }
    try {
      await apiPost<AdminIdentity, LoginValues>("/auth/login", parsedValues.data);
      router.replace("/admin/dashboard");
      router.refresh();
    } catch (error: unknown) {
      setRequestError(
        error instanceof Error ? error.message : "Sign-in failed. Check your details and retry.",
      );
    }
  });

  return (
    <main className="admin-login page-shell">
      <Card className="admin-login__card">
        <p className="eyebrow">Admin sign in</p>
        <h1>Welcome back</h1>
        <p>Sign in to manage orders, expenses, and store settings.</p>
        <form className="admin-form" noValidate onSubmit={submitLogin}>
          <TextField
            autoComplete="username"
            error={form.formState.errors.email?.message}
            label="Admin email"
            required
            type="email"
            {...emailRegistration}
          />
          <TextField
            autoComplete="current-password"
            error={form.formState.errors.password?.message}
            label="Password"
            required
            type="password"
            {...passwordRegistration}
          />
          {requestError ? (
            <p className="form-field__error" role="alert">
              {requestError}
            </p>
          ) : null}
          <Button disabled={form.formState.isSubmitting} type="submit">
            {form.formState.isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
