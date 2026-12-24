import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { keepTopic, keptTopic } from "@/lib/kept-topic";
import TopicStart from "./TopicStart";

const mocks = vi.hoisted(() => ({ push: vi.fn(), user: null as null | { id: number } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/features/auth/useSession", () => ({
  useSession: () => ({ user: mocks.user }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  mocks.user = null;
  sessionStorage.clear();
});

const field = () => screen.getByLabelText("What's your next post about?");

it("keeps the topic for a visitor and opens the sign-up page", async () => {
  render(<TopicStart />);
  await userEvent.type(field(), "  Methi in pots {Enter}");
  expect(keptTopic()).toBe("Methi in pots");
  expect(mocks.push).toHaveBeenCalledWith("/login?mode=signup");
});

it("takes a signed-in writer straight to the workspace", async () => {
  mocks.user = { id: 1 };
  render(<TopicStart />);
  await userEvent.type(field(), "Methi in pots{Enter}");
  expect(mocks.push).toHaveBeenCalledWith("/dashboard");
});

it("forgets an older topic when the field is empty", async () => {
  keepTopic("An older topic");
  render(<TopicStart />);
  await userEvent.click(screen.getByRole("button", { name: "Start writing" }));
  expect(keptTopic()).toBe("");
  expect(mocks.push).toHaveBeenCalledWith("/login?mode=signup");
});

it("still works when the browser blocks storage", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage blocked", "SecurityError");
  });
  render(<TopicStart />);
  await userEvent.type(field(), "Methi in pots{Enter}");
  expect(mocks.push).toHaveBeenCalledWith("/login?mode=signup");
});

it("never puts the topic in the address, even before the scripts load", () => {
  const { container } = render(<TopicStart />);
  const form = container.querySelector("form")!;
  expect(form.getAttribute("action")).toBe("/login");
  // A native submit would send every named field, so the topic field must not be sent.
  expect(new FormData(form).get("mode")).toBe("signup");
  expect(field()).not.toHaveAttribute("name");
});
