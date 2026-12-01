import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import SignIn from "../app/(auth)/sign-in";
import SignUp from "../app/(auth)/sign-up";
import { readAuthCode } from "../lib/auth/oauth";
import { fieldErrors, signInSchema, signUpSchema } from "../lib/auth/schemas";
import { renderWithProviders } from "./test-utils";

const mockSignIn = jest.fn();
const mockSignUp = jest.fn();
jest.mock("../lib/supabase", () => ({
  getSupabase: () => ({ auth: { signInWithPassword: mockSignIn, signUp: mockSignUp } }),
}));
jest.mock("../lib/auth/oauth", () => ({
  ...jest.requireActual("../lib/auth/oauth"),
  signInWithGoogle: jest.fn(),
}));
jest.mock("expo-router", () => {
  const { Text } = require("react-native");
  return { Link: ({ children }: { children: string }) => <Text>{children}</Text> };
});

beforeEach(() => {
  mockSignIn.mockReset();
  mockSignUp.mockReset();
});

describe("auth schemas", () => {
  it("rejects bad email and empty password", () => {
    const r = signInSchema.safeParse({ email: "nope", password: "" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(fieldErrors(r.error)).toEqual({
        email: "mobile.auth.errors.emailInvalid",
        password: "mobile.auth.errors.passwordRequired",
      });
    }
  });
  it("sign-up needs 8+ chars and matching confirmation", () => {
    const short = signUpSchema.safeParse({ email: "a@b.co", password: "123", confirm: "123" });
    expect(short.success).toBe(false);
    const mismatch = signUpSchema.safeParse({
      email: "a@b.co",
      password: "12345678",
      confirm: "1234567x",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success)
      expect(fieldErrors(mismatch.error).confirm).toBe("mobile.auth.errors.passwordMismatch");
    expect(
      signUpSchema.safeParse({ email: " a@b.co ", password: "12345678", confirm: "12345678" })
        .success,
    ).toBe(true);
  });
  it("reads the PKCE code from a redirect URL", () => {
    expect(readAuthCode("homemoney://sign-in?code=abc%20d&x=1")).toBe("abc d");
    expect(readAuthCode("homemoney://sign-in#error=denied")).toBeNull();
  });
});

describe("sign-in screen", () => {
  it("shows validation errors and does not call Supabase", async () => {
    await renderWithProviders(<SignIn />);
    await fireEvent.changeText(screen.getByLabelText("Email"), "not-an-email");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("That email doesn't look right.")).toBeTruthy();
    expect(screen.getByText("Enter your password.")).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("submits valid credentials", async () => {
    mockSignIn.mockResolvedValue({ error: null });
    await renderWithProviders(<SignIn />);
    await fireEvent.changeText(screen.getByLabelText("Email"), "me@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "secret");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(mockSignIn).toHaveBeenCalledWith({ email: "me@example.com", password: "secret" }),
    );
  });

  it("shows the Google button", async () => {
    await renderWithProviders(<SignIn />);
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeTruthy();
  });
});

describe("sign-up screen", () => {
  it("flags a short password and mismatched confirmation", async () => {
    await renderWithProviders(<SignUp />);
    await fireEvent.changeText(screen.getByLabelText("Email"), "me@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "123");
    await fireEvent.changeText(screen.getByLabelText("Confirm password"), "124");
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Use at least 8 characters.")).toBeTruthy();
    expect(mockSignUp).not.toHaveBeenCalled();
  });
});
