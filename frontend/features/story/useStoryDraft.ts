"use client";

import {
  skipToken,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { PostLanguage } from "@/lib/api/articles";
import type { StoryQuestion } from "@/lib/api/schemas";

export type StoryStep = "topic" | "ask" | "review";
export type StoryDraft = {
  step: StoryStep;
  topic: string;
  questions: StoryQuestion[] | null;
  /** One per question; an empty string means skipped. */
  answers: string[];
  current: number;
  /** Null until the writer chooses; the topic's script decides the suggestion. */
  language: PostLanguage | null;
  /** The AI needs one more detail in the topic before it can write. */
  clarification: string | null;
};

const EMPTY: StoryDraft = {
  step: "topic",
  topic: "",
  questions: null,
  answers: [],
  current: 0,
  language: null,
  clarification: null,
};

const draftKey = (userId: number) => ["story-draft", userId];

/** Hand a topic over from the workspace; the questions start straight away. */
export function startStory(client: QueryClient, userId: number, topic: string) {
  client.setQueryData<StoryDraft>(draftKey(userId), { ...EMPTY, step: "ask", topic });
}

/**
 * The answers live in this tab's memory only, like the workspace's unsaved edits:
 * they survive moving between pages and are cleared when the user signs out.
 */
export function useStoryDraft(userId: number) {
  const client = useQueryClient();
  const queryKey = draftKey(userId);
  const { data } = useQuery<StoryDraft>({
    queryKey,
    queryFn: skipToken,
    enabled: false,
    gcTime: Infinity,
    initialData: EMPTY,
  });
  return {
    draft: data ?? EMPTY,
    update: (patch: Partial<StoryDraft> | ((now: StoryDraft) => Partial<StoryDraft>)) =>
      client.setQueryData<StoryDraft>(queryKey, (now = EMPTY) => ({
        ...now,
        ...(typeof patch === "function" ? patch(now) : patch),
      })),
    clear: () => client.setQueryData<StoryDraft>(queryKey, EMPTY),
  };
}
