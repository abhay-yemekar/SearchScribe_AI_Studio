import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import AuthForm from "./AuthForm";

const mocks = vi.hoisted(() => ({ push: vi.fn(), login: vi.fn(), apiFetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/lib/api/auth", () => ({
  login: mocks.login,
  signup: vi.fn(),
  googleLogin: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ apiFetch: mocks.apiFetch }));

/** What the API client throws when a host or proxy answers instead of our API. */
const gatewayError = new ApiError(429, {
  error: { code: "HTTP_429", message: "SearchScribe isn't responding.", request_id: "-" },
});

function submit() {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "reader@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "correct-horse-1" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
}

describe("AuthForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiFetch.mockResolvedValue({ enabled: false });
  });
  afterEach(() => vi.useRealTimers());

  it("shows and hides the password without submitting or losing it", async () => {
    render(<AuthForm />);
    const password = screen.getByLabelText("Password");
    fireEvent.change(password, { target: { value: "correct-horse-1" } });
    expect(password).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    expect(password).toHaveValue("correct-horse-1");

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
    expect(mocks.login).not.toHaveBeenCalled();
    await screen.findByText(/Google login isn't available here/);
  });

  it("shows the topic that is waiting in the workspace, and nothing without one", async () => {
    const { rerender } = render(<AuthForm initialMode="signup" topic="Methi in pots" />);
    expect(screen.getByText("Methi in pots").parentElement).toHaveTextContent(
      "We kept your topic: Methi in pots",
    );
    rerender(<AuthForm initialMode="signup" />);
    expect(screen.queryByText(/We kept your topic/)).not.toBeInTheDocument();
    await screen.findByText(/Google login isn't available here/);
  });

  it("says the service is down instead of offering password login", async () => {
    mocks.apiFetch.mockRejectedValueOnce(gatewayError);
    render(<AuthForm />);

    const notice = await screen.findByRole("alert");
    expect(notice).toHaveTextContent("We can't reach SearchScribe right now");
    expect(notice).toHaveTextContent("Your password isn't the problem");
    expect(screen.queryByText(/still available/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText(/Google login isn't available here/);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["a gateway reply", gatewayError],
    ["a network failure", new TypeError("Failed to fetch")],
  ])("shows the same notice when login meets %s", async (_name, failure) => {
    mocks.login.mockRejectedValueOnce(failure);
    render(<AuthForm />);
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We can't reach SearchScribe right now",
    );
    expect(screen.queryByText(/backend|429|fetch/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("reader@example.com");
  });

  it("keeps the API's own message for a wrong password", async () => {
    mocks.login.mockRejectedValueOnce(
      new ApiError(401, {
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Wrong email or password.",
          request_id: "r1",
        },
      }),
    );
    render(<AuthForm />);
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Wrong email or password.",
    );
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("explains a slow session check after a few seconds", () => {
    vi.useFakeTimers();
    render(<AuthForm sessionPending />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking your session");
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole("status")).toHaveTextContent("SearchScribe is waking up");
  });

  it("clears errors and shows the password rule when switching to sign up", async () => {
    render(<AuthForm />);
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    await screen.findByText("Enter a valid email");
    fireEvent.click(
      screen.getByRole("button", { name: "Don't have an account? Sign up" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Enter a valid email")).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "Use 8–128 characters, including a letter and a digit.",
    );
  });
});
