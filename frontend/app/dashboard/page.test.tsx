import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import type { ArticleDetail } from "@/lib/api/schemas";
import { keepTopic } from "@/lib/kept-topic";
import { ApiError } from "@/lib/api/errors";
import DashboardPage from "./page";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  list: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
  restore: vi.fn(),
  getArticle: vi.fn(),
  versions: vi.fn(),
  generate: vi.fn(),
  logout: vi.fn(),
}));
const original: ArticleDetail = {
  id: 1,
  title: "Original title",
  query: "Original topic",
  status: "complete",
  current_version: 1,
  content: {
    title: "Original title",
    introduction: "Original introduction",
    sections: [
      {
        id: "section01",
        heading: "First section",
        paragraphs: ["First paragraph"],
        bullets: [],
      },
    ],
    conclusion: "Original conclusion",
  },
  seo: {
    title: "SEO title",
    description: "SEO description.",
    keywords: ["article"],
    og_title: null,
    og_description: null,
    canonical_url: null,
    robots: "index, follow",
  },
  markdown: "# Original title",
  html: "<h1>Original title</h1>",
  created_at: "2026-10-13T00:00:00Z",
  updated_at: "2026-10-13T00:00:00Z",
};
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onNavigate,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children: ReactNode;
    onNavigate?: (event: { preventDefault: () => void }) => void;
  }) => (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        event.preventDefault();
        onNavigate?.(event);
      }}
    >
      {children}
    </a>
  ),
}));
vi.mock("@/features/auth/useSession", () => ({
  useSession: () => ({
    token: "test",
    user: { id: 1, name: "Test" },
    bootstrapping: false,
    logout: mocks.logout,
  }),
}));
vi.mock("@/lib/api/articles", () => ({
  listArticles: (...args: unknown[]) => mocks.list(...args),
  getArticle: (...args: unknown[]) => mocks.getArticle(...args),
  listVersions: (...args: unknown[]) => mocks.versions(...args),
  fetchRewriteStyles: async () => ({ styles: [{ key: "genz", label: "Gen Z" }] }),
  saveArticle: (...args: unknown[]) => mocks.save(...args),
  deleteArticle: (...args: unknown[]) => mocks.remove(...args),
  generateArticle: (...args: unknown[]) => mocks.generate(...args),
  duplicateArticle: vi.fn(),
  restoreVersion: (...args: unknown[]) => mocks.restore(...args),
  rewriteArticle: vi.fn(),
}));

function createView(
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  }),
) {
  // These tests exercise draft transitions, not initial API loading. Keep mocked
  // snapshots ready so parallel suite load cannot delay the list of posts.
  if (!client.getQueryData(["articles", ""]))
    client.setQueryData(["articles", ""], {
      pages: [
        {
          items: [original, { ...original, id: 2, title: "Other article" }],
          next_cursor: null,
        },
      ],
      pageParams: [null],
    });
  if (!client.getQueryData(["article", 1])) client.setQueryData(["article", 1], original);
  const view = render(
    <QueryClientProvider client={client}>
      <DashboardPage />
    </QueryClientProvider>,
  );
  return { ...view, client };
}
async function editArticle() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: /^original title/i }));
  await user.click(await screen.findByRole("button", { name: "Edit post" }));
  return user;
}

async function changeIntroduction(
  user: ReturnType<typeof userEvent.setup>,
  suffix: string,
) {
  const introduction = screen.getByLabelText("Introduction");
  await user.clear(introduction);
  await user.paste(`${original.content.introduction}${suffix}`);
  // Draft state is mirrored through QueryClient; wait for that visible transition
  // before triggering an action that consults the shared draft snapshot.
  await screen.findByText("Unsaved changes");
}

// The open post is in the address, which jsdom keeps from one test to the next.
beforeEach(() => window.history.replaceState(null, "", "/dashboard"));

describe("workspace unsaved edits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getArticle.mockImplementation(async (id: number) => ({ ...original, id }));
    mocks.versions.mockResolvedValue({ items: [] });
    mocks.list.mockResolvedValue({
      items: [original, { ...original, id: 2, title: "Other article" }],
      next_cursor: null,
    });
    mocks.remove.mockResolvedValue(undefined);
    mocks.save.mockResolvedValue({ ...original, current_version: 2 });
    Object.defineProperties(HTMLDialogElement.prototype, {
      showModal: {
        configurable: true,
        value: vi.fn(function (this: HTMLDialogElement) {
          this.setAttribute("open", "");
        }),
      },
      close: {
        configurable: true,
        value: vi.fn(function (this: HTMLDialogElement) {
          this.removeAttribute("open");
        }),
      },
    });
  });

  it("switches views without warning when the open editor is unchanged", async () => {
    createView();
    const user = await editArticle();
    await user.click(screen.getByRole("tab", { name: "SEO" }));
    await screen.findByRole("button", { name: "Edit SEO" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Post" }));
    await screen.findByRole("button", { name: "Edit post" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("starts with the topic typed on the home page, and uses it only once", async () => {
    keepTopic("  Methi in pots  ");
    const { client, unmount } = createView();
    expect(await screen.findByLabelText("Topic")).toHaveValue("Methi in pots");
    unmount();
    createView(client);
    expect(await screen.findByLabelText("Topic")).toHaveValue("");
  });

  it("shows the topic form, not the post that was open, for a topic from the home page", async () => {
    const { client, unmount } = createView();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^original title/i }));
    await screen.findByRole("button", { name: "Edit post" });
    unmount();
    keepTopic("Methi in pots");
    createView(client);
    expect(await screen.findByLabelText("Topic")).toHaveValue("Methi in pots");
    expect(window.location.search).toBe("");
  });

  it("asks before a topic from the home page replaces unsaved text, and keeps both", async () => {
    const { client, unmount } = createView();
    const user = await editArticle();
    await changeIntroduction(user, " More.");
    unmount();
    keepTopic("Methi in pots");
    createView(client);
    expect(await screen.findByRole("dialog")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /keep/i }));
    expect(screen.getByLabelText("Introduction")).toHaveValue(
      `${original.content.introduction} More.`,
    );
  });

  it("keeps the topic and asks for a missing detail", async () => {
    mocks.generate.mockRejectedValueOnce(
      new ApiError(400, {
        error: {
          code: "TOPIC_CLARIFICATION_REQUIRED",
          message: "Which location do you mean by ABC Trek?",
          request_id: "fixture",
        },
      }),
    );
    createView();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Topic"), "ABC Trek");
    await user.click(screen.getByRole("button", { name: "Quick draft" }));
    expect(
      await screen.findByText(/Which location do you mean by ABC Trek\?/),
    ).toBeVisible();
    const topic = screen.getByLabelText("Topic");
    expect(topic).toHaveValue("ABC Trek");
    await waitFor(() => expect(topic).toHaveFocus());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    mocks.generate.mockResolvedValueOnce({ ...original, id: 3 });
    await user.type(topic, " in Nepal");
    await user.click(screen.getByRole("button", { name: "Quick draft" }));
    expect(await screen.findByRole("button", { name: "Edit post" })).toBeVisible();
    expect(mocks.generate).toHaveBeenLastCalledWith(
      "ABC Trek in Nepal",
      expect.stringMatching(/^[\w-]{36}$/),
    );
  });

  it.each(["New post", "All posts"])(
    "asks before %s leaves a changed draft, and keeps it",
    async (name) => {
      createView();
      const user = await editArticle();
      await changeIntroduction(user, " unsaved");
      await user.click(screen.getByRole("button", { name }));
      await screen.findByRole("dialog", { name: "Discard unsaved changes?" });
      await user.click(screen.getByRole("button", { name: "Keep editing" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.getByLabelText("Introduction")).toHaveValue(
        "Original introduction unsaved",
      );
    },
  );

  it("says a post is being written when the request was started on another page", async () => {
    const { client } = createView();
    await screen.findByLabelText("Topic");
    act(() => {
      void client
        .getMutationCache()
        .build(client, {
          mutationKey: ["workspace-action", 1, "generate"],
          mutationFn: () => new Promise(() => {}),
        })
        .execute(undefined);
    });
    expect(
      await screen.findByRole("heading", { name: "Writing your post" }),
    ).toBeVisible();
  });

  it("keeps the posts on screen when more of them can't be loaded", async () => {
    const { client } = createView();
    const user = userEvent.setup();
    mocks.list.mockRejectedValue(new Error("The server is busy."));
    act(() => {
      client.setQueryData(["articles", ""], {
        pages: [{ items: [original], next_cursor: "1" }],
        pageParams: [null],
      });
    });
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The server is busy.");
    expect(mocks.list).toHaveBeenLastCalledWith(20, "1", "");
    expect(screen.getByRole("button", { name: /^original title/i })).toBeVisible();
  });

  it("searches the posts and says when nothing matches", async () => {
    createView();
    const user = userEvent.setup();
    mocks.list.mockResolvedValue({ items: [], next_cursor: null });
    await user.type(await screen.findByLabelText("Search your posts"), " tea ");
    expect(await screen.findByText("No posts match “tea”.")).toBeVisible();
    expect(mocks.list).toHaveBeenLastCalledWith(20, null, "tea");
    await user.clear(screen.getByLabelText("Search your posts"));
    expect(await screen.findByRole("button", { name: /^original title/i })).toBeVisible();
  });

  describe("with the details beside the post", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
    });
    afterEach(() => vi.unstubAllGlobals());

    it("changes the panel without touching unsaved text, and locks other edits", async () => {
      createView();
      const user = await editArticle();
      await changeIntroduction(user, " unsaved");
      await user.click(screen.getByRole("tab", { name: "SEO" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Introduction")).toHaveValue(
        "Original introduction unsaved",
      );
      expect(screen.getByRole("button", { name: "Edit SEO" })).toBeDisabled();
      expect(screen.getByText("Save or discard your post changes first.")).toBeVisible();
    });

    it("returns to unsaved text without asking when the screen gets narrow", async () => {
      let matches = true;
      const listeners = new Set<() => void>();
      vi.stubGlobal("matchMedia", () => ({
        get matches() {
          return matches;
        },
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) =>
          listeners.delete(listener),
      }));
      createView();
      const user = await editArticle();
      await changeIntroduction(user, " unsaved");
      await user.click(screen.getByRole("tab", { name: "SEO" }));
      matches = false;
      act(() => listeners.forEach((listener) => listener()));
      expect(screen.queryByLabelText("Introduction")).not.toBeInTheDocument();
      await user.click(screen.getByRole("tab", { name: "Post" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Introduction")).toHaveValue(
        "Original introduction unsaved",
      );
    });

    it("closes an unchanged editor when another part is edited", async () => {
      createView();
      const user = await editArticle();
      await user.click(screen.getByRole("tab", { name: "SEO" }));
      await user.click(screen.getByRole("button", { name: "Edit SEO" }));
      expect(await screen.findByLabelText(/SEO Title/)).toBeVisible();
      expect(screen.queryByLabelText("Introduction")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Edit post" })).toBeEnabled();
    });

    it("asks before the panel replaces unsaved SEO", async () => {
      createView();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^original title/i }));
      await user.click(await screen.findByRole("tab", { name: "SEO" }));
      await user.click(screen.getByRole("button", { name: "Edit SEO" }));
      await user.type(screen.getByLabelText(/SEO Title/), " changed");
      expect(screen.getByRole("button", { name: "Edit post" })).toBeDisabled();
      await user.click(screen.getByRole("tab", { name: "Versions" }));
      const dialog = await screen.findByRole("dialog", {
        name: "Discard unsaved changes?",
      });
      expect(dialog).toBeVisible();
      await user.click(screen.getByRole("button", { name: "Discard changes" }));
      expect(screen.getByRole("tab", { name: "Versions" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });
  });

  it("navigates away from a changed draft only after explicit discard", async () => {
    createView();
    const user = await editArticle();
    await changeIntroduction(user, " unsaved");
    await user.click(screen.getByRole("link", { name: "SearchScribe home" }));
    await screen.findByRole("dialog", { name: "Discard unsaved changes?" });
    expect(mocks.push).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
  });

  it("saves against the captured base version and retains a conflicted draft", async () => {
    const view = createView();
    const user = await editArticle();
    await changeIntroduction(user, " local edit");
    act(() =>
      view.client.setQueryData(["article", 1], {
        ...original,
        current_version: 2,
        content: { ...original.content, introduction: "New server text" },
        seo: { ...original.seo, description: "New server SEO" },
      }),
    );
    mocks.save.mockRejectedValue(
      new Error("A newer version exists; reload before saving."),
    );
    await user.click(screen.getByRole("button", { name: "Save version" }));
    await screen.findByText("A newer version exists; reload before saving.");
    expect(mocks.save).toHaveBeenCalledWith(
      1,
      1,
      expect.objectContaining({ introduction: "Original introduction local edit" }),
      original.seo,
    );
    expect(screen.getByLabelText("Introduction")).toHaveValue(
      "Original introduction local edit",
    );
    expect(screen.getByText("Unsaved changes")).toBeVisible();
  });

  it("retains drafts across route remounts and sends a waiting delete", async () => {
    const view = createView();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Delete Other article" }));
    await editArticle();
    await changeIntroduction(user, " keep me");
    expect(mocks.remove).not.toHaveBeenCalled();
    view.unmount();
    // Leaving the workspace sends a delete that is still waiting for Undo.
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith(2));
    createView(view.client);
    expect(await screen.findByLabelText("Introduction")).toHaveValue(
      "Original introduction keep me",
    );
    expect(screen.getByText("Unsaved changes")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "New post" }));
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it("blocks navigation and unload during saving, then clears only after successful save", async () => {
    let complete!: (value: ArticleDetail) => void;
    mocks.save.mockReturnValue(
      new Promise((resolve) => {
        complete = resolve;
      }),
    );
    createView();
    const user = await editArticle();
    await changeIntroduction(user, " saved");
    await user.click(screen.getByRole("button", { name: "Save version" }));
    expect(await screen.findByText("Saving changes…")).toBeVisible();
    expect(screen.getByLabelText("Introduction")).toBeDisabled();
    expect(screen.getByRole("button", { name: "New post" })).toBeDisabled();
    await user.click(screen.getByRole("link", { name: "SearchScribe home" }));
    expect(mocks.push).not.toHaveBeenCalled();
    const unload = new Event("beforeunload", { cancelable: true });
    fireEvent(window, unload);
    expect(unload.defaultPrevented).toBe(true);
    await act(async () => complete({ ...original, current_version: 2 }));
    await waitFor(() =>
      expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument(),
    );
    expect(screen.queryByText("Saving changes…")).not.toBeInTheDocument();
  });

  it("keeps a remounted workspace locked until its earlier save settles", async () => {
    let complete!: (value: ArticleDetail) => void;
    mocks.save.mockReturnValue(
      new Promise((resolve) => {
        complete = resolve;
      }),
    );
    const view = createView();
    const user = await editArticle();
    await changeIntroduction(user, " before back");
    await user.click(screen.getByRole("button", { name: "Save version" }));
    view.unmount();
    createView(view.client);
    expect(await screen.findByLabelText("Introduction")).toBeDisabled();
    expect(screen.getByLabelText("Introduction")).toHaveValue(
      "Original introduction before back",
    );
    expect(screen.getByText("Saving changes…")).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Account" }));
    expect(mocks.push).not.toHaveBeenCalled();
    await act(async () =>
      complete({
        ...original,
        current_version: 2,
        content: {
          ...original.content,
          introduction: "Original introduction before back",
        },
      }),
    );
    expect(await screen.findByRole("button", { name: "Edit post" })).toBeEnabled();
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
    expect(view.client.getQueryData(["workspace-draft", 1])).toEqual(
      expect.objectContaining({ draft: null }),
    );
  });

  it("restores against the version on screen and clears a stale-restore error on success", async () => {
    const version = (n: number, change_type: string) => ({
      version: n,
      change_type,
      word_count: 3,
      complete_snapshot: true,
      created_at: "2026-10-13T00:00:00Z",
    });
    mocks.getArticle.mockImplementation(async (id: number) => ({
      ...original,
      id,
      current_version: 2,
    }));
    mocks.versions.mockResolvedValue({
      items: [version(2, "edit"), version(1, "generation")],
    });
    mocks.restore
      .mockRejectedValueOnce(
        new ApiError(409, {
          error: {
            code: "STALE_ARTICLE_VERSION",
            message: "This article changed after you opened it. Reload before restoring.",
            request_id: "fixture",
          },
        }),
      )
      .mockResolvedValueOnce({ ...original, current_version: 3 });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    client.setQueryData(["article", 1], { ...original, current_version: 2 });
    createView(client);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^original title/i }));
    await user.click(screen.getByRole("tab", { name: "Versions" }));

    await user.click(await screen.findByRole("button", { name: "Restore" }));
    expect(mocks.restore).toHaveBeenCalledWith(1, 1, 2);
    expect(await screen.findByText(/changed after you opened it/)).toBeVisible();

    await user.click(await screen.findByRole("button", { name: "Restore" }));
    await waitFor(() =>
      expect(screen.queryByText(/changed after you opened it/)).not.toBeInTheDocument(),
    );
  });

  describe("deleting articles", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });
    afterEach(() => {
      vi.useRealTimers();
    });
    const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const row = (title: string) =>
      screen.queryByRole("button", { name: new RegExp(`^${title}`, "i") });

    it("hides the article at once and deletes it only after the undo window", async () => {
      const user = setup();
      createView();
      await user.click(
        await screen.findByRole("button", { name: "Delete Other article" }),
      );

      expect(row("Other article")).not.toBeInTheDocument();
      expect(screen.getByText("Deleted “Other article”.")).toBeVisible();
      expect(screen.getByRole("button", { name: "Undo" })).toHaveFocus();
      await act(() => vi.advanceTimersByTimeAsync(9_000));
      expect(mocks.remove).not.toHaveBeenCalled();
      await act(() => vi.advanceTimersByTimeAsync(1_000));
      expect(mocks.remove).toHaveBeenCalledWith(2);
      expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    });

    it("restores the article on Undo and never deletes it", async () => {
      const user = setup();
      createView();
      await user.click(
        await screen.findByRole("button", { name: "Delete Other article" }),
      );
      await user.click(screen.getByRole("button", { name: "Undo" }));

      expect(row("Other article")).toBeVisible();
      await act(() => vi.advanceTimersByTimeAsync(15_000));
      expect(mocks.remove).not.toHaveBeenCalled();
    });

    it("closes the open article on delete and reopens it on Undo", async () => {
      const user = setup();
      createView();
      await user.click(await screen.findByRole("button", { name: /^original title/i }));
      expect(await screen.findByRole("button", { name: "Edit post" })).toBeVisible();

      await user.click(screen.getByText("Export and more"));
      await user.click(screen.getByRole("button", { name: "Delete Original title" }));
      expect(screen.queryByRole("button", { name: "Edit post" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Undo" }));

      expect(await screen.findByRole("button", { name: "Edit post" })).toBeVisible();
      expect(mocks.remove).not.toHaveBeenCalled();
    });

    it("sends a waiting delete straight away when another article is deleted", async () => {
      const user = setup();
      createView();
      await user.click(
        await screen.findByRole("button", { name: "Delete Other article" }),
      );
      await user.click(screen.getByRole("button", { name: "Delete Original title" }));

      await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith(2));
      expect(mocks.remove).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Deleted “Original title”.")).toBeVisible();
    });

    it("sends a waiting delete when the page is closed", async () => {
      const user = setup();
      createView();
      await user.click(
        await screen.findByRole("button", { name: "Delete Other article" }),
      );

      act(() => {
        window.dispatchEvent(new Event("pagehide"));
      });

      expect(mocks.remove).toHaveBeenCalledWith(2, { keepalive: true });
    });
  });

  it("does not resurrect a private draft cache when a save returns after logout", async () => {
    let complete!: (value: ArticleDetail) => void;
    mocks.save.mockReturnValue(
      new Promise((resolve) => {
        complete = resolve;
      }),
    );
    const view = createView();
    const user = await editArticle();
    await changeIntroduction(user, " local");
    await user.click(screen.getByRole("button", { name: "Save version" }));
    view.unmount();
    view.client.clear();
    await act(async () => complete({ ...original, current_version: 2 }));
    expect(view.client.getQueryData(["workspace-draft", 1])).toBeUndefined();
    expect(view.client.getQueryData(["article", 1])).toBeUndefined();
  });

  it("keeps the open post in the address, and opens the post an address names", async () => {
    const { unmount } = createView();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^other article/i }));
    await waitFor(() => expect(window.location.search).toBe("?article=2"));
    await user.click(screen.getByRole("button", { name: "New post" }));
    await waitFor(() => expect(window.location.search).toBe(""));
    expect(screen.getByLabelText("Topic")).toHaveFocus();
    unmount();

    window.history.replaceState(null, "", "/dashboard?article=1");
    createView();
    expect(
      await screen.findByRole("heading", { name: "Original title", level: 1 }),
    ).toHaveFocus();
  });
});
