import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthScreen } from "../features/auth/auth-screen.jsx";
const auth = vi.hoisted(() => ({ signIn: vi.fn(), signUp: vi.fn() }));
vi.mock("../lib/auth-client.js", () => ({
  authClient: { signIn: { email: auth.signIn }, signUp: { email: auth.signUp } },
}));
let container;
let root;
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<AuthScreen />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function submit() {
  const form = container.querySelector("form");
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}
describe("authentication screen", () => {
  it("shows a retry message for a rate-limited sign-in and clears it when switching modes", async () => {
    auth.signIn.mockResolvedValue({ error: { status: 429, message: "Backend error details" } });
    await act(async () => submit());
    expect(auth.signIn).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="alert"]')).toHaveTextContent(
      "Too many requests. Wait a moment and try again.",
    );
    const changeMode = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Create account",
    );
    act(() => changeMode.click());
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.querySelector("#display-name")).toBeInTheDocument();
    auth.signUp.mockResolvedValue({ error: { status: 400, message: "Choose a longer password." } });
    await act(async () => submit());
    expect(auth.signUp).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="alert"]')).toHaveTextContent(
      "Choose a longer password.",
    );
  });
  it("keeps the submit button disabled until the request settles and recovers from network errors", async () => {
    let reject;
    auth.signIn.mockReturnValue(
      new Promise((_resolve, rejectRequest) => {
        reject = rejectRequest;
      }),
    );
    const button = container.querySelector('button[type="submit"]');
    act(() => submit());
    expect(button).toBeDisabled();
    await act(async () => reject(new Error("Network disconnected")));
    expect(container.querySelector('[role="alert"]')).toHaveTextContent(
      "We couldn’t complete that request.",
    );
    expect(button).toBeEnabled();
  });
});
