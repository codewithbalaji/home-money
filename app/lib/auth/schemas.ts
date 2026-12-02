import { z } from "zod";

export const MIN_PASSWORD_LENGTH = 8;

// Messages are i18n keys (resolved by the form), not copy.
const email = z
  .string()
  .trim()
  .min(1, "mobile.auth.errors.emailRequired")
  .pipe(z.email("mobile.auth.errors.emailInvalid"));

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "mobile.auth.errors.passwordRequired"),
});

export const signUpSchema = z
  .object({
    email,
    password: z.string().min(MIN_PASSWORD_LENGTH, "mobile.auth.errors.passwordShort"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "mobile.auth.errors.passwordMismatch",
  });

export type FieldErrors = Partial<Record<string, string>>;

/** First error key per field, or null when valid. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
