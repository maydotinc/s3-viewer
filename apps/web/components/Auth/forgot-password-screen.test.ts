// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mountedRuntime, submitForm } from "@/components/test-helpers";
import { flushRuntime } from "@/lib/test/runtime";
import ForgotPasswordScreen from "./forgot-password-screen";

const h = vi.hoisted(() => ({
   requestPasswordReset: vi.fn(),
   onEmailChange: (_value: string) => {},
   emailError: undefined as string | null | undefined,
   signUpMode: "open",
}));

vi.mock("@/lib/auth", () => ({
   requestPasswordReset: h.requestPasswordReset,
}));
vi.mock("@/lib/hooks/queries/useInstanceConfig", () => ({
   default: () => ({ data: { emailEnabled: true }, isPending: false }),
   emailState: () => "enabled",
   signUpPolicyState: () => ({ mode: h.signUpMode, domains: [] }),
}));
vi.mock("next/link", () => ({
   default: ({ children }: { children: ReactNode }) =>
      createElement("a", null, children),
}));
vi.mock("./auth-layout", () => ({
   AuthLayout: ({ children }: { children: ReactNode }) =>
      createElement("main", null, children),
   StepHeader: ({ title, children }: { title: string; children: ReactNode }) =>
      createElement("header", null, createElement("h1", null, title), children),
}));
vi.mock("./email-field", () => ({
   default: (props: {
      error: string | null;
      onChange: (value: string) => void;
   }) => {
      h.onEmailChange = props.onChange;
      h.emailError = props.error;
      return null;
   },
}));

const view = mountedRuntime();
const mountScreen = async () =>
   (await view.mount(createElement(ForgotPasswordScreen))).container;

const buttonNamed = (container: HTMLElement, name: string) =>
   Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === name
   )!;

const reachSentStep = async (container: HTMLElement) => {
   await act(async () => h.onEmailChange("person@example.com"));
   await act(async () => {
      submitForm(container);
   });
   await flushRuntime();
   expect(container.querySelector("h1")?.textContent).toBe("Check your inbox");
};

beforeEach(() => {
   h.requestPasswordReset.mockReset();
   h.requestPasswordReset.mockResolvedValue({});
   h.signUpMode = "open";
});

describe("an address that gets no reset email", () => {
   it("points to sign-up, whatever the address", async () => {
      const container = await mountScreen();
      await reachSentStep(container);
      expect(container.textContent).toContain("create an account");
   });

   it("returns to an empty form to try another address", async () => {
      const container = await mountScreen();
      await reachSentStep(container);
      await act(async () =>
         buttonNamed(container, "Use another email").click()
      );
      expect(container.querySelector("h1")?.textContent).toBe(
         "Reset your password"
      );
      expect(h.emailError).toBeNull();
   });

   it("offers no sign-up when sign-ups are closed", async () => {
      h.signUpMode = "closed";
      const container = await mountScreen();
      await reachSentStep(container);
      expect(container.textContent).toContain("Use another email");
      expect(container.textContent).not.toContain("create an account");
   });
});
