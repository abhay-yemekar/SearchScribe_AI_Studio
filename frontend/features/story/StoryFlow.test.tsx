import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import StoryFlow from "./StoryFlow";
import { startStory } from "./useStoryDraft";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  questions: vi.fn(),
  generate: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/lib/api/articles", () => ({
  fetchStoryQuestions: mocks.questions,
  generateArticle: mocks.generate,
}));

const QUESTIONS = [
  { question: "What went wrong?", why: "Readers trust a mistake." },
  { question: "What would you skip?", why: "An honest no helps." },
  { question: "Which moment stayed with you?", why: "It makes the post yours." },
];
const apiError = (code: string, message: string, status = 400) =>
  new ApiError(status, { error: { code, message, request_id: "r1" } });

function open(topic?: string) {
  const client = new QueryClient();
  if (topic) startStory(client, 7, topic);
  const view = () => (
    <QueryClientProvider client={client}>
      <StoryFlow userId={7} />
    </QueryClientProvider>
  );
  return { user: userEvent.setup(), client, view, ...render(view()) };
}
const answer = () => screen.getByLabelText("Your answer");
const soFar = () => within(screen.getByRole("region", { name: "Your story so far" }));

describe("Your story", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.questions.mockResolvedValue({ questions: QUESTIONS, tailored: true });
    mocks.generate.mockResolvedValue({ id: 42 });
  });

  it("asks about the topic, skips a question, and writes from the answers given", async () => {
    const { user } = open();
    await user.type(screen.getByLabelText("Topic"), "A weekend in Munnar");
    await user.click(screen.getByRole("button", { name: "Ask me" }));

    const first = await screen.findByRole("heading", { name: "What went wrong?" });
    expect(first).toHaveFocus();
    expect(mocks.questions).toHaveBeenCalledWith("A weekend in Munnar");
    expect(soFar().getByText(/anyone could write this post/)).toBeVisible();

    await user.type(answer(), "Bus ki line do ghante ki thi");
    expect(soFar().getByText("Bus ki line do ghante ki thi")).toBeVisible();
    expect(soFar().getByText(/1 part of this post/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Skip" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next question" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));
    await user.type(answer(), " Tea in the fog ");
    await user.click(screen.getByRole("button", { name: "Finish my story" }));
    await user.click(screen.getByRole("button", { name: "Write my post" }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/dashboard?article=42"));
    expect(mocks.generate).toHaveBeenCalledWith(
      "A weekend in Munnar",
      expect.stringMatching(/^[\w-]{16,}$/),
      [
        { question: "What went wrong?", answer: "Bus ki line do ghante ki thi" },
        { question: "Which moment stayed with you?", answer: "Tea in the fog" },
      ],
      "english",
    );
  });

  it("starts with the questions when the workspace hands over a topic", async () => {
    open("Composting");
    expect(
      await screen.findByRole("heading", { name: "What went wrong?" }),
    ).toBeVisible();
    expect(mocks.questions).toHaveBeenCalledWith("Composting");
  });

  it("keeps the answers when the writer leaves the page and returns", async () => {
    const { user, view, rerender } = open("Composting");
    await user.type(await screen.findByLabelText("Your answer"), "Too wet");
    rerender(<p>Another page</p>);
    rerender(view());
    expect(answer()).toHaveValue("Too wet");
    expect(mocks.questions).toHaveBeenCalledTimes(1);
  });

  it("goes back to an earlier answer", async () => {
    const { user } = open("Composting");
    await user.type(await screen.findByLabelText("Your answer"), "Too wet");
    await user.click(screen.getByRole("button", { name: "Next question" }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(answer()).toHaveValue("Too wet");
  });

  it("asks for a missing detail and keeps the story", async () => {
    mocks.generate.mockRejectedValueOnce(
      apiError("TOPIC_CLARIFICATION_REQUIRED", "Which Munnar trip do you mean?"),
    );
    const { user } = open("Munnar");
    await user.type(await screen.findByLabelText("Your answer"), "Long queue");
    for (const name of ["Next question", "Skip", "Skip"])
      await user.click(screen.getByRole("button", { name }));
    await user.click(screen.getByRole("button", { name: "Write my post" }));

    expect(await screen.findByText(/Which Munnar trip do you mean/)).toBeVisible();
    await user.type(screen.getByLabelText("Topic"), " in April");
    await user.click(screen.getByRole("button", { name: "Back to my story" }));
    await user.click(screen.getByRole("button", { name: "Write my post" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.generate).toHaveBeenLastCalledWith(
      "Munnar in April",
      expect.any(String),
      [{ question: "What went wrong?", answer: "Long queue" }],
      "english",
    );
    expect(mocks.questions).toHaveBeenCalledTimes(1);
  });

  it("keeps the story when writing fails", async () => {
    mocks.generate.mockRejectedValueOnce(
      apiError("GENERATION_FAILED", "Unable to generate content right now.", 502),
    );
    const { user } = open("Munnar");
    await user.type(await screen.findByLabelText("Your answer"), "Long queue");
    for (const name of ["Next question", "Skip", "Skip"])
      await user.click(screen.getByRole("button", { name }));
    await user.click(screen.getByRole("button", { name: "Write my post" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to generate");
    expect(soFar().getByText("Long queue")).toBeVisible();
    expect(screen.getByRole("button", { name: "Write my post" })).toBeEnabled();
  });

  it("doesn't move someone who left while the post was being written", async () => {
    let finish!: (article: { id: number }) => void;
    mocks.generate.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const { user, unmount } = open("Munnar");
    await user.type(await screen.findByLabelText("Your answer"), "Long queue");
    for (const name of ["Next question", "Skip", "Skip"])
      await user.click(screen.getByRole("button", { name }));
    await user.click(screen.getByRole("button", { name: "Write my post" }));
    expect(
      await screen.findByRole("heading", { name: "Writing your post" }),
    ).toBeVisible();
    unmount();
    await act(async () => finish({ id: 42 }));
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("tells the workspace when the post fails after someone left", async () => {
    let fail!: (error: Error) => void;
    mocks.generate.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const { user, unmount, client } = open("Munnar");
    await user.type(await screen.findByLabelText("Your answer"), "Long queue");
    for (const name of ["Next question", "Skip", "Skip"])
      await user.click(screen.getByRole("button", { name }));
    await user.click(screen.getByRole("button", { name: "Write my post" }));
    expect(
      await screen.findByRole("heading", { name: "Writing your post" }),
    ).toBeVisible();
    client.setQueryData(["workspace-draft", 7], { selectedId: 3, actionError: null });
    unmount();
    await act(async () => fail(new Error("The writer stopped.")));
    expect(client.getQueryData(["workspace-draft", 7])).toEqual({
      selectedId: 3,
      actionError: expect.stringContaining("The writer stopped."),
    });
  });

  it("offers another try when the questions don't load", async () => {
    mocks.questions.mockRejectedValueOnce(
      apiError("EMAIL_VERIFICATION_REQUIRED", "Verify your email address first.", 403),
    );
    const { user } = open("Munnar");
    expect(await screen.findByText("Verify your email address first.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "What went wrong?" }),
    ).toBeVisible();
  });

  it("can write from research alone, and says so", async () => {
    const { user } = open("Munnar");
    for (let i = 0; i < 3; i++)
      await user.click(await screen.findByRole("button", { name: "Skip" }));
    await user.click(screen.getByRole("button", { name: "Write without my story" }));
    await waitFor(() =>
      expect(mocks.generate).toHaveBeenCalledWith(
        "Munnar",
        expect.any(String),
        [],
        "english",
      ),
    );
  });

  it.each([
    ["Munnar trip", "English"],
    ["मुन्नार की सैर", "हिन्दी"],
  ])(
    "suggests a language for “%s” and lets the writer change it",
    async (topic, first) => {
      const { user } = open(topic);
      await user.type(await screen.findByLabelText("Your answer"), "Long queue");
      for (const name of ["Next question", "Skip", "Skip"])
        await user.click(screen.getByRole("button", { name }));
      expect(screen.getByRole("radio", { name: first })).toBeChecked();
      await user.click(screen.getByRole("radio", { name: "Hinglish" }));
      await user.click(screen.getByRole("button", { name: "Write my post" }));
      await waitFor(() => expect(mocks.generate.mock.lastCall?.[3]).toBe("hinglish"));
    },
  );

  it("adds what the browser heard to the answer", async () => {
    let recognizer!: {
      lang: string;
      onresult: (event: object) => void;
      onend: () => void;
    };
    vi.stubGlobal(
      "webkitSpeechRecognition",
      class {
        constructor() {
          recognizer = this as never;
        }
        start() {}
        stop() {
          recognizer.onend();
        }
        abort() {}
      },
    );
    const { user } = open("Munnar");
    await user.type(await screen.findByLabelText("Your answer"), "Pehle,");
    await user.selectOptions(screen.getByLabelText("Language you speak"), "hi-IN");
    await user.click(screen.getByRole("button", { name: "Speak instead" }));
    expect(recognizer.lang).toBe("hi-IN");
    const heard = Object.assign([{ transcript: " लाइन लंबी थी " }], { isFinal: true });
    recognizer.onresult({ resultIndex: 0, results: [heard] });
    await waitFor(() => expect(answer()).toHaveValue("Pehle, लाइन लंबी थी"));
    // Moving on stops the recording, but its last words still belong to this question.
    await user.click(screen.getByRole("button", { name: "Next question" }));
    const late = Object.assign([{ transcript: "बहुत" }], { isFinal: true });
    act(() => recognizer.onresult({ resultIndex: 0, results: [late] }));
    expect(answer()).toHaveValue("");
    expect(screen.getByRole("button", { name: "Speak instead" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(answer()).toHaveValue("Pehle, लाइन लंबी थी बहुत");
    vi.unstubAllGlobals();
  });
});
