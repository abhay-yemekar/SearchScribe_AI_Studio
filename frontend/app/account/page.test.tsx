import { render as renderView, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "./page";
import { useSession } from "@/features/auth/useSession";
import { fetchAllowance, fetchConnections, updateName } from "@/lib/api/account";
import {
  changePassword,
  fetchCurrentUser,
  linkGoogle,
  requestEmailVerification,
} from "@/lib/api/auth";

const { router, google } = vi.hoisted(() => ({
  router: { replace: vi.fn() },
  google: { props: null as null | { onCredential: (value: string) => Promise<void> } },
}));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/features/auth/useSession", () => ({ useSession: vi.fn() }));
vi.mock("@/features/auth/GoogleSignIn", () => ({
  default: (props: NonNullable<typeof google.props>) => {
    google.props = props;
    return (
      <button type="button" onClick={() => void props.onCredential("google-proof")}>
        Choose Google account
      </button>
    );
  },
}));
vi.mock("@/lib/api/account", () => ({
  fetchAllowance: vi.fn(),
  fetchConnections: vi.fn(),
  updateName: vi.fn(),
}));
vi.mock("@/lib/api/auth", () => ({
  fetchCurrentUser: vi.fn(),
  requestEmailVerification: vi.fn(),
  linkGoogle: vi.fn(),
  addPassword: vi.fn(),
  changePassword: vi.fn(),
  passwordAddChallenge: vi.fn(),
}));

const user = {
  id: 1,
  name: "Writer",
  email: "writer@example.com",
  created_at: "2026-10-09",
  email_verified: false,
};
const setUser = vi.fn();
const logout = vi.fn();

function signedIn(changes: Partial<ReturnType<typeof useSession>> = {}) {
  vi.mocked(useSession).mockReturnValue({
    token: "signed-in",
    user,
    bootstrapping: false,
    setUser,
    logout,
    ...changes,
  });
}

function render(element: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderView(element, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  google.props = null;
  signedIn();
  logout.mockResolvedValue(undefined);
  vi.mocked(fetchConnections).mockResolvedValue({ password: true, google: true });
  vi.mocked(fetchAllowance).mockResolvedValue({
    daily_limit: 3,
    left: 2,
    resets_at: "2026-12-24T00:00:00Z",
  });
  vi.mocked(requestEmailVerification).mockResolvedValue({
    message: "If email delivery is available, verification instructions will be sent.",
  });
  vi.mocked(fetchCurrentUser).mockResolvedValue({ ...user, email_verified: true });
});
afterEach(() => vi.useRealTimers());

describe("email", () => {
  it("sends the link, offers it again, and notices a verified address", async () => {
    const interaction = userEvent.setup();
    render(<AccountPage />);
    expect(screen.getByText("Email not verified")).toBeVisible();
    await screen.findByText("Google is linked to your account.");
    await interaction.click(
      screen.getByRole("button", { name: "Send verification email" }),
    );
    expect(
      await screen.findByText(/verification instructions will be sent/),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Resend verification email" }),
    ).toBeEnabled();
    await interaction.click(screen.getByRole("button", { name: "I've opened the link" }));
    await waitFor(() =>
      expect(setUser).toHaveBeenCalledWith({ ...user, email_verified: true }),
    );
  });

  it("asks nothing once the address is verified", async () => {
    signedIn({ user: { ...user, email_verified: true } });
    render(<AccountPage />);
    expect(screen.getByText("Email verified")).toBeVisible();
    expect(screen.queryByRole("button", { name: /verification email/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "I've opened the link" })).toBeNull();
    await screen.findByText("Google is linked to your account.");
  });

  it("allows another try after sending fails", async () => {
    vi.mocked(requestEmailVerification).mockRejectedValueOnce(new Error("offline"));
    const interaction = userEvent.setup();
    render(<AccountPage />);
    const send = screen.getByRole("button", { name: "Send verification email" });
    await interaction.click(send);
    expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection");
    await interaction.click(send);
    await screen.findByText(/verification instructions will be sent/);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("drafts left", () => {
  it("shows what is left today and when the count starts again", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-23T12:00:00Z"), toFake: ["Date"] });
    render(<AccountPage />);
    const block = screen.getByRole("region", { name: "Drafts left today" });
    expect(await within(block).findByText("2")).toBeVisible();
    expect(block).toHaveTextContent("2 of 3 drafts and rewrites left today");
    expect(block).toHaveTextContent(
      /The count starts again (today|tomorrow) at .*[ap]m/i,
    );
    expect(block.querySelectorAll("i")).toHaveLength(3);
    expect(block.querySelectorAll("i.is-left")).toHaveLength(2);
  });

  it("says so when the count can't be loaded, and tries again", async () => {
    vi.mocked(fetchAllowance).mockRejectedValueOnce(new Error("offline"));
    render(<AccountPage />);
    const block = screen.getByRole("region", { name: "Drafts left today" });
    await within(block).findByText(/couldn't check how many drafts/);
    await userEvent.click(within(block).getByRole("button", { name: "Try again" }));
    expect(await within(block).findByText("2")).toBeVisible();
  });
});

describe("name", () => {
  it("saves a new name and returns to the Edit button", async () => {
    vi.mocked(updateName).mockResolvedValue({ ...user, name: "Asha" });
    const interaction = userEvent.setup();
    render(<AccountPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Writer" })).toBeVisible();
    await interaction.click(screen.getByRole("button", { name: "Edit name" }));
    // The old name is selected, so typing replaces it.
    await interaction.keyboard("  Asha {Enter}");
    expect(updateName).toHaveBeenCalledWith("Asha");
    await screen.findByText("Name saved.");
    expect(setUser).toHaveBeenCalledWith({ ...user, name: "Asha" });
    expect(screen.getByRole("button", { name: "Edit name" })).toHaveFocus();
  });

  it("keeps what was typed when saving fails, and refuses an empty name", async () => {
    vi.mocked(updateName).mockRejectedValue(new Error("offline"));
    const interaction = userEvent.setup();
    render(<AccountPage />);
    await interaction.click(screen.getByRole("button", { name: "Edit name" }));
    const field = screen.getByLabelText("Your name");
    await interaction.clear(field);
    await interaction.click(screen.getByRole("button", { name: "Save name" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write a name.");
    expect(updateName).not.toHaveBeenCalled();
    await interaction.type(field, "Asha");
    await interaction.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByText(/couldn't save your name/)).toBeVisible();
    expect(field).toHaveValue("Asha");
    await interaction.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { level: 1, name: "Writer" })).toBeVisible();
    expect(setUser).not.toHaveBeenCalled();
  });
});

describe("how you log in", () => {
  it("does not guess while loading or after a failure", async () => {
    vi.mocked(fetchConnections).mockRejectedValueOnce(new Error("offline"));
    render(<AccountPage />);
    expect(screen.getByText("Loading how you log in…")).toBeVisible();
    expect(screen.queryByRole("button", { name: /password form/ })).toBeNull();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't load how you log in.",
    );
    const part = screen.getByRole("region", { name: "How you log in" });
    await userEvent.click(within(part).getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("button", { name: "Change password form" }),
    ).toBeVisible();
  });

  it("links Google with the password, then says both ways work", async () => {
    vi.mocked(fetchConnections).mockResolvedValue({ password: true, google: false });
    vi.mocked(linkGoogle).mockResolvedValue(undefined);
    const interaction = userEvent.setup();
    render(<AccountPage />);
    await interaction.click(
      await screen.findByRole("button", { name: "Link Google account" }),
    );
    expect(screen.queryByRole("button", { name: "Choose Google account" })).toBeNull();
    await interaction.type(
      screen.getByLabelText("Current password to link Google"),
      "OldPassword123",
    );
    await interaction.click(
      screen.getByRole("button", { name: "Choose Google account" }),
    );
    expect(linkGoogle).toHaveBeenCalledWith("google-proof", "OldPassword123");
    expect(await screen.findByText("Google is linked to your account.")).toBeVisible();
    expect(screen.getByText(/You can log in either way now/)).toBeVisible();
    expect(screen.queryByLabelText("Current password to link Google")).toBeNull();
  });

  it("offers a Google-only account a password and no way to unlink itself", async () => {
    vi.mocked(fetchConnections).mockResolvedValue({ password: false, google: true });
    render(<AccountPage />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Add password form" }),
    );
    expect(screen.getByRole("region", { name: "Add a password" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Google account/ })).toBeNull();
  });
});

it("keeps the password confirmation visible after the session ends", async () => {
  vi.mocked(changePassword).mockResolvedValue(undefined);
  const interaction = userEvent.setup();
  const view = render(<AccountPage />);
  await interaction.click(
    await screen.findByRole("button", { name: "Change password form" }),
  );
  await interaction.type(screen.getByLabelText("Current password"), "OldPassword123");
  await interaction.type(screen.getByLabelText("New password"), "NewPassword123");
  await interaction.type(screen.getByLabelText("Confirm new password"), "NewPassword123");
  await interaction.click(screen.getByRole("button", { name: "Change password" }));
  expect(
    await screen.findByText("Your password is changed. Log in with the new one."),
  ).toBeVisible();
  signedIn({ token: null, user: null });
  view.rerender(<AccountPage />);
  expect(screen.getByRole("link", { name: "Go to login" })).toHaveAttribute(
    "href",
    "/login",
  );
  expect(screen.getByRole("link", { name: "Back to website" })).toHaveAttribute(
    "href",
    "/",
  );
  expect(screen.queryByLabelText("New password")).toBeNull();
  expect(router.replace).not.toHaveBeenCalled();
  expect(setUser).toHaveBeenCalledWith(null);
});

it("logs out from the bar, and sends a visitor without a session to login", async () => {
  const view = render(<AccountPage />);
  await userEvent.click(screen.getByRole("button", { name: "Log out" }));
  expect(logout).toHaveBeenCalledOnce();
  signedIn({ token: null, user: null });
  view.rerender(<AccountPage />);
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
  expect(screen.getByRole("heading", { name: "Opening your account" })).toBeVisible();
});
