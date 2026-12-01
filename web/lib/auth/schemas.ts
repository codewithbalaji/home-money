import { z } from "zod";

/** Error messages are i18n keys under `webAuth.errors`; forms translate them. */
export const emailSchema = z
  .string()
  .trim()
  .min(1, "emailRequired")
  .pipe(z.email({ error: "emailInvalid" }));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "passwordRequired"),
});

export const signupSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "passwordRequired").min(8, "passwordShort"),
});

export type AuthField = "email" | "password";
export type AuthFieldErrors = Partial<Record<AuthField, string>>;

/** First error key per field (or undefined when valid). */
export function validateAuth(
  schema: typeof loginSchema | typeof signupSchema,
  input: { email: string; password: string },
):
  | { ok: true; data: { email: string; password: string } }
  | { ok: false; errors: AuthFieldErrors } {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: AuthFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if ((field === "email" || field === "password") && !errors[field])
      errors[field] = issue.message;
  }
  return { ok: false, errors };
}
