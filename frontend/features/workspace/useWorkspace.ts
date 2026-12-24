"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  keepPreviousData,
  skipToken,
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type { PhotoDraft } from "@/features/articles/PhotosPanel";
import { actionErrorMessage } from "@/features/articles/action-error";
import { draftIsDirty, type EditorDraft } from "@/features/articles/useEditorDraft";
import { useGenerationRecovery } from "@/features/articles/useGenerationRecovery";
import { useUndoableDelete } from "@/features/articles/useUndoableDelete";
import type { useSession } from "@/features/auth/useSession";
import { startStory } from "@/features/story/useStoryDraft";
import {
  deleteArticle,
  duplicateArticle,
  fetchRewriteStyles,
  generateArticle,
  getArticle,
  listArticles,
  listVersions,
  restoreVersion,
  rewriteArticle,
  saveArticle,
  saveArticlePhotos,
} from "@/lib/api/articles";
import { isApiError } from "@/lib/api/errors";
import type { ArticleContent, ArticleDetail, Seo } from "@/lib/api/schemas";
import { forgetTopic, keptTopic } from "@/lib/kept-topic";
import { useMediaQuery } from "@/lib/useMediaQuery";

/** From this width the post and its details are side by side; keep in step with poster.css. */
const WIDE = "(min-width: 1100px)";

type DraftSession =
  | {
      id: string;
      revision: number;
      kind: "article";
      base: ArticleDetail;
      editor: EditorDraft<ArticleContent>;
    }
  | {
      id: string;
      revision: number;
      kind: "seo";
      base: ArticleDetail;
      editor: EditorDraft<Seo | null>;
    }
  | {
      id: string;
      revision: number;
      kind: "photos";
      base: ArticleDetail;
      editor: EditorDraft<PhotoDraft[]>;
    };
type WorkspaceMemory = {
  selectedId: number | null;
  activeTab: string;
  draft: DraftSession | null;
  editorEpoch: number;
  actionError: string | null;
  clarification: string | null;
};

const DRAFT_NAMES = { article: "post", seo: "SEO", photos: "photo" } as const;

/** The workspace's state and actions. The components in this folder only show them. */
export function useWorkspace(session: ReturnType<typeof useSession>) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { token, user, logout } = session;
  const recovery = useGenerationRecovery(user!.id);
  const memoryKey = ["workspace-draft", user!.id];
  const memoryQuery = useQuery<WorkspaceMemory>({
    queryKey: memoryKey,
    queryFn: skipToken,
    enabled: false,
    gcTime: Infinity,
    initialData: {
      selectedId: null,
      activeTab: "article",
      draft: null,
      editorEpoch: 0,
      actionError: null,
      clarification: null,
    },
  });
  const memory = memoryQuery.data!;
  const remember = (
    patch:
      Partial<WorkspaceMemory> | ((current: WorkspaceMemory) => Partial<WorkspaceMemory>),
  ) => {
    queryClient.setQueryData<WorkspaceMemory>(memoryKey, (current) =>
      current
        ? { ...current, ...(typeof patch === "function" ? patch(current) : patch) }
        : current,
    );
  };
  // A route remount can restore drafts in this tab; logout/password changes clear QueryClient.
  const sharedPending =
    useIsMutating({ mutationKey: ["workspace-action", user!.id] }) > 0;

  // A topic typed on the home page before signing up or logging in.
  const [query, setQuery] = useState(keptTopic);
  const [search, setSearch] = useState("");
  const wide = useMediaQuery(WIDE);
  const {
    selectedId,
    activeTab,
    draft: draftSession,
    editorEpoch,
    actionError,
    clarification,
  } = memory;
  const setActionError = (error: string | null) => remember({ actionError: error });
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const pendingAction = useRef<(() => void) | null>(null);
  const dirty = draftIsDirty<unknown>(draftSession?.editor);
  const setSelectedId = (id: number | null) => remember({ selectedId: id });
  const setActiveTab = (tab: string) => remember({ activeTab: tab });
  const clearDraft = () => {
    remember((current) => ({ draft: null, editorEpoch: current.editorEpoch + 1 }));
  };
  const [style, setStyle] = useState("genz");
  const queryInputRef = useRef<HTMLInputElement>(null);
  const topicWanted = useRef(false);
  const focusTopic = () => {
    // In an open post, or while a draft is written, the field isn't there yet; the effect
    // below focuses it when it returns.
    if (queryInputRef.current) queryInputRef.current.focus();
    else topicWanted.current = true;
  };
  const articlesQuery = useInfiniteQuery({
    queryKey: ["articles", search],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listArticles(20, pageParam, search),
    placeholderData: keepPreviousData, // Keep the list steady while a search runs.
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    enabled: !!token,
  });

  const articles = articlesQuery.data?.pages.flatMap((page) => page.items) ?? [];

  const selectedQuery = useQuery({
    queryKey: ["article", selectedId],
    queryFn: () => getArticle(selectedId as number),
    enabled: !!token && selectedId !== null,
  });

  const versionsQuery = useQuery({
    queryKey: ["versions", selectedId],
    queryFn: () => listVersions(selectedId as number),
    enabled: !!token && selectedId !== null,
  });

  const stylesQuery = useQuery({
    queryKey: ["rewrite-styles"],
    queryFn: fetchRewriteStyles,
    enabled: !!token,
    staleTime: Infinity,
  });

  const invalidateSelected = useCallback(() => {
    if (selectedId !== null) {
      void queryClient.invalidateQueries({ queryKey: ["article", selectedId] });
      void queryClient.invalidateQueries({ queryKey: ["versions", selectedId] });
    }
    void queryClient.invalidateQueries({ queryKey: ["articles"] });
  }, [queryClient, selectedId]);

  const generate = useMutation({
    mutationKey: ["workspace-action", user!.id, "generate"],
    mutationFn: (topic: string) => recovery.run((key) => generateArticle(topic, key)),
    onSuccess: (detail) => {
      setActionError(null);
      remember({ clarification: null });
      setSelectedId(detail.id);
      setActiveTab("article");
      setQuery("");
      void queryClient.invalidateQueries({ queryKey: ["articles"] });
    },
    onError: (error) => {
      if (isApiError(error) && error.code === "TOPIC_CLARIFICATION_REQUIRED") {
        remember({ actionError: null, clarification: error.message });
        focusTopic();
      } else {
        setActionError(actionErrorMessage(error));
      }
    },
  });

  // Also true for a post started on /write: its request carries on after leaving that page.
  const writing =
    useIsMutating({ mutationKey: ["workspace-action", user!.id, "generate"] }) > 0;
  useEffect(() => {
    if (!topicWanted.current || !queryInputRef.current) return;
    topicWanted.current = false;
    queryInputRef.current.focus();
  }, [selectedId, writing]);

  const rewrite = useMutation({
    mutationKey: ["workspace-action", user!.id, "rewrite"],
    mutationFn: () =>
      recovery.run((key) => rewriteArticle(selectedId as number, style, key)),
    onSuccess: invalidateSelected,
    onError: (error) => setActionError(actionErrorMessage(error)),
  });

  const remove = useMutation({
    mutationKey: ["workspace-action", user!.id, "delete"],
    mutationFn: (id: number) => deleteArticle(id),
    onSuccess: (_data, id) => {
      if (id === selectedId) setSelectedId(null);
      void queryClient.invalidateQueries({ queryKey: ["articles"] });
    },
    onError: (error) => setActionError((error as Error).message),
  });
  const pendingDelete = useUndoableDelete({
    commit: (id) => remove.mutate(id),
    commitOnPageHide: (id) => {
      void deleteArticle(id, { keepalive: true })
        .then(() => queryClient.invalidateQueries({ queryKey: ["articles"] }))
        .catch(() => undefined); // Best effort; the article reappears if this fails.
    },
  });
  const visibleArticles = articles.filter(
    (article) => article.id !== pendingDelete.pending?.id,
  );

  const duplicate = useMutation({
    mutationKey: ["workspace-action", user!.id, "duplicate"],
    mutationFn: (id: number) => duplicateArticle(id),
    onSuccess: (detail) => {
      setSelectedId(detail.id);
      void queryClient.invalidateQueries({ queryKey: ["articles"] });
    },
    onError: (error) => setActionError((error as Error).message),
  });

  const restore = useMutation({
    mutationKey: ["workspace-action", user!.id, "restore"],
    mutationFn: ({ version, base }: { version: number; base: number }) =>
      restoreVersion(selectedId as number, version, base),
    onSuccess: () => {
      setActionError(null);
      invalidateSelected();
    },
    onError: (error) => {
      setActionError((error as Error).message);
      // A 409 means a newer version exists; show it so the restore can be retried.
      invalidateSelected();
    },
  });

  const save = useMutation({
    mutationKey: ["workspace-action", user!.id, "save"],
    mutationFn: ({
      base,
      content,
      seo,
    }: {
      base: ArticleDetail;
      content: ArticleContent;
      seo: Seo;
      owner: { id: string; revision: number };
    }) => {
      return saveArticle(base.id, base.current_version, content, seo);
    },
    onSuccess: (updated, variables) => {
      const current = queryClient.getQueryData<WorkspaceMemory>(memoryKey);
      if (!current) return; // A logout/password change cleared the private cache.
      setActionError(null);
      queryClient.setQueryData(["article", updated.id], updated);
      if (
        current.draft?.id === variables.owner.id &&
        current.draft.revision === variables.owner.revision
      )
        clearDraft();
      invalidateSelected();
    },
    onError: (error) => setActionError((error as Error).message),
  });

  const photoSave = useMutation({
    mutationKey: ["workspace-action", user!.id, "photos"],
    mutationFn: ({
      base,
      photos,
    }: {
      base: ArticleDetail;
      photos: PhotoDraft[];
      owner: { id: string; revision: number };
    }) =>
      saveArticlePhotos(
        base.id,
        base.current_version,
        photos.map(({ id, selection_token, alt, section_id }) => ({
          id,
          selection_token,
          alt,
          section_id,
        })),
      ),
    onSuccess: (updated, variables) => {
      const current = queryClient.getQueryData<WorkspaceMemory>(memoryKey);
      if (!current) return;
      setActionError(null);
      queryClient.setQueryData(["article", updated.id], updated);
      if (
        current.draft?.id === variables.owner.id &&
        current.draft.revision === variables.owner.revision
      )
        clearDraft();
      invalidateSelected();
    },
    onError: (error) => setActionError(actionErrorMessage(error)),
  });

  const detail = selectedQuery.data;
  const busy = sharedPending;
  const saving =
    useIsMutating({ mutationKey: ["workspace-action", user!.id, "save"] }) > 0;
  const requestAction = (action: () => void) => {
    if (queryClient.isMutating({ mutationKey: ["workspace-action", user!.id] })) return;
    const currentDraft = queryClient.getQueryData<WorkspaceMemory>(memoryKey)?.draft;
    const currentDirty = draftIsDirty<unknown>(currentDraft?.editor);
    if (currentDirty) {
      pendingAction.current = action;
      setConfirmDiscard(true);
    } else {
      clearDraft();
      action();
    }
  };
  const updateArticleDraft = (editor: EditorDraft<ArticleContent>) => {
    remember((current) => {
      const previous = current.draft?.kind === "article" ? current.draft : null;
      const next: DraftSession | null =
        editor.editing && detail
          ? {
              id: previous?.id ?? crypto.randomUUID(),
              revision: (previous?.revision ?? 0) + 1,
              kind: "article",
              base: previous?.base ?? structuredClone(detail),
              editor,
            }
          : null;
      return { draft: next };
    });
  };
  const updateSeoDraft = (editor: EditorDraft<Seo | null>) => {
    remember((current) => {
      const previous = current.draft?.kind === "seo" ? current.draft : null;
      const next: DraftSession | null =
        editor.editing && detail
          ? {
              id: previous?.id ?? crypto.randomUUID(),
              revision: (previous?.revision ?? 0) + 1,
              kind: "seo",
              base: previous?.base ?? structuredClone(detail),
              editor,
            }
          : null;
      return { draft: next };
    });
  };
  const updatePhotoDraft = (editor: EditorDraft<PhotoDraft[]>) => {
    remember((current) => {
      const previous = current.draft?.kind === "photos" ? current.draft : null;
      return {
        draft:
          editor.editing && detail
            ? {
                id: previous?.id ?? crypto.randomUUID(),
                revision: (previous?.revision ?? 0) + 1,
                kind: "photos",
                base: previous?.base ?? structuredClone(detail),
                editor,
              }
            : null,
      };
    });
  };

  useEffect(() => {
    if (!dirty && !saving && !photoSave.isPending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving, photoSave.isPending]);

  // Each article has its own address: /dashboard?article=12 can be reloaded or bookmarked.
  const addressRead = useRef(false);
  useEffect(() => {
    if (!addressRead.current) {
      addressRead.current = true;
      const newTopic = keptTopic() !== "";
      forgetTopic();
      if (newTopic && selectedId !== null) {
        // It starts a new post, so show the form and not the post that was open before.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        requestAction(() => setSelectedId(null));
        return;
      }
      const wanted = Number(new URLSearchParams(window.location.search).get("article"));
      if (Number.isSafeInteger(wanted) && wanted > 0 && wanted !== selectedId) {
        // The address is an external source, read once when the workspace opens.
        requestAction(() => {
          setSelectedId(wanted);
          setActiveTab("article");
        });
        return;
      }
    }
    window.history.replaceState(
      null,
      "",
      selectedId === null ? "/dashboard" : `/dashboard?article=${selectedId}`,
    );
    // Only a change of article changes the address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const handleStory = () => {
    const topic = query.trim();
    if (topic.length < 3) {
      setActionError("Enter a topic (at least 3 characters).");
      queryInputRef.current?.focus();
      return;
    }
    requestAction(() => {
      startStory(queryClient, user!.id, topic);
      router.push("/write");
    });
  };

  const handleGenerate = () => {
    const topic = query.trim();
    if (topic.length < 3) {
      setActionError("Enter a topic (at least 3 characters).");
      return;
    }
    requestAction(() => {
      setActionError(null);
      remember({ clarification: null });
      generate.mutate(topic);
    });
  };

  const editing = draftSession?.kind ?? null;
  /** Why another part can't be edited now: only one unsaved change is kept at a time. */
  const editLock = (kind: DraftSession["kind"]) =>
    dirty && editing && editing !== kind
      ? `Save or discard your ${DRAFT_NAMES[editing]} changes first.`
      : undefined;
  /** Starting to edit one part closes an unchanged editor that is open in another. */
  const editorKey = (kind: DraftSession["kind"]) =>
    `${kind}-${selectedId}-${editorEpoch}-${editing && editing !== kind ? "closed" : "open"}`;

  const showTab = (tab: string) => {
    if (tab === activeTab) return;
    // Going to what is being edited is safe, and beside the post so is any other panel.
    if (editing === null || tab === editing || (wide && editing === "article"))
      setActiveTab(tab);
    else requestAction(() => setActiveTab(tab));
  };
  const openPost = (id: number) =>
    requestAction(() => {
      setSelectedId(id);
      setActiveTab("article");
      setActionError(null);
      window.scrollTo(0, 0);
    });
  const showPosts = (then?: () => void) =>
    requestAction(() => {
      setSelectedId(null);
      remember({ actionError: null, clarification: null });
      window.scrollTo(0, 0);
      then?.();
    });
  const deletePost = ({ id, title }: { id: number; title: string }) => {
    const hide = () => {
      pendingDelete.schedule({ id, title, wasOpen: id === selectedId });
      if (id === selectedId) setSelectedId(null);
    };
    if (id === selectedId) requestAction(hide);
    else if (!busy) hide();
  };
  const undoDelete = () => {
    const restored = pendingDelete.undo();
    // Reopen it only if nothing else was opened in the meantime.
    if (restored?.wasOpen && selectedId === null) {
      setSelectedId(restored.id);
      setActiveTab("article");
    }
  };
  const leaveTo = (path: string) => requestAction(() => router.push(path));
  const checkRequest = async () => {
    const id = await recovery.check();
    if (!id) return;
    requestAction(() => {
      setSelectedId(id);
      setActiveTab("article");
      setActionError(null);
      for (const key of [["articles"], ["article", id], ["versions", id]])
        void queryClient.invalidateQueries({ queryKey: key });
    });
  };
  const draftToSave = <K extends DraftSession["kind"]>(kind: K) => {
    const current = queryClient.getQueryData<WorkspaceMemory>(memoryKey)?.draft;
    if (
      current?.kind !== kind ||
      queryClient.isMutating({ mutationKey: ["workspace-action", user!.id] })
    )
      throw new Error(`There is no ${DRAFT_NAMES[kind]} change to save.`);
    return current as Extract<DraftSession, { kind: K }>;
  };
  const saveContent = async (content: ArticleContent) => {
    const { id, revision, base } = draftToSave("article");
    if (!base.seo) throw new Error("SEO metadata is required before saving.");
    await save.mutateAsync({ base, content, seo: base.seo, owner: { id, revision } });
  };
  const saveSeo = async (seo: Seo) => {
    const { id, revision, base } = draftToSave("seo");
    await save.mutateAsync({ base, content: base.content, seo, owner: { id, revision } });
  };
  const savePhotos = async (photos: PhotoDraft[]) => {
    const { id, revision, base } = draftToSave("photos");
    await photoSave.mutateAsync({ base, photos, owner: { id, revision } });
  };

  return {
    user,
    wide,
    busy,
    dirty,
    saving,
    detail,
    selectedId,
    selectedQuery,
    versionsQuery,
    posts: { items: visibleArticles, query: articlesQuery, search, setSearch },
    topic: { value: query, set: setQuery, clarification },
    topicRef: queryInputRef,
    actionError,
    recovery,
    sharedPending,
    writing,
    rewrite,
    restore,
    remove,
    duplicate,
    styles: stylesQuery.data?.styles ?? [{ key: "genz", label: "Gen Z" }],
    style,
    setStyle,
    activeTab,
    showTab,
    editorKey,
    editLock,
    draft: draftSession,
    updateArticleDraft,
    updateSeoDraft,
    updatePhotoDraft,
    saveContent,
    saveSeo,
    savePhotos,
    requestAction,
    openPost,
    showPosts,
    focusTopic,
    deletePost,
    undoDelete,
    pendingDelete,
    leaveTo,
    logout,
    checkRequest,
    handleStory,
    handleGenerate,
    discard: {
      asking: confirmDiscard,
      keep: () => {
        pendingAction.current = null;
        setConfirmDiscard(false);
      },
      confirm: () => {
        const action = pendingAction.current;
        pendingAction.current = null;
        setConfirmDiscard(false);
        clearDraft();
        action?.();
      },
    },
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
