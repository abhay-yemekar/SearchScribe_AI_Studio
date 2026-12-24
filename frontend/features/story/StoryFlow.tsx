"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mic, Square } from "lucide-react";

import BrandLogo from "@/components/brand/BrandLogo";
import { Spinner } from "@/components/shared/States";
import { actionErrorMessage } from "@/features/articles/action-error";
import { useGenerationRecovery } from "@/features/articles/useGenerationRecovery";
import {
  fetchStoryQuestions,
  generateArticle,
  type PostLanguage,
} from "@/lib/api/articles";
import { isApiError } from "@/lib/api/errors";
import { useSpeech } from "./useSpeech";
import { useStoryDraft } from "./useStoryDraft";

const MAX_ANSWER = 1500;
const LANGUAGES: { value: PostLanguage; label: string }[] = [
  { value: "english", label: "English" },
  { value: "hinglish", label: "Hinglish" },
  { value: "hindi", label: "हिन्दी" },
];

export default function StoryFlow({ userId }: { userId: number }) {
  const router = useRouter();
  const client = useQueryClient();
  const recovery = useGenerationRecovery(userId);
  const { draft, update, clear } = useStoryDraft(userId);
  const { step, topic, answers, current } = draft;
  const [error, setError] = useState<string | null>(null);
  const [spoken, setSpoken] = useState("en-IN");
  const heading = useRef<HTMLHeadingElement>(null);

  const loaded = useQuery({
    queryKey: ["story-questions", userId, topic],
    queryFn: () => fetchStoryQuestions(topic),
    enabled: step === "ask" && !draft.questions,
    staleTime: Infinity,
    retry: false,
  });
  const questions = draft.questions ?? loaded.data?.questions ?? null;
  const question = questions?.[current];
  const told = answers.filter((answer) => answer?.trim()).length;
  const language =
    draft.language ?? (/[\u0900-\u097f]/.test(topic) ? "hindi" : "english");

  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const openArticle = (id: number) => {
    clear();
    void client.invalidateQueries({ queryKey: ["articles"] });
    // Someone who has left this page finds the post in their list; don't move them.
    if (!here.current) return;
    router.push(`/dashboard?article=${id}`);
  };

  const write = useMutation({
    mutationKey: ["workspace-action", userId, "generate"],
    mutationFn: () =>
      recovery.run((key) =>
        generateArticle(
          topic,
          key,
          (questions ?? []).flatMap(({ question: asked }, i) =>
            answers[i]?.trim() ? [{ question: asked, answer: answers[i].trim() }] : [],
          ),
          language,
        ),
      ),
    onSuccess: (article) => openArticle(article.id),
    onError: (failure) => {
      if (isApiError(failure) && failure.code === "TOPIC_CLARIFICATION_REQUIRED")
        update({ step: "topic", clarification: failure.message, questions });
      else setError(actionErrorMessage(failure));
      // Someone who has left this page reads it in the workspace instead.
      if (!here.current)
        client.setQueryData<{ actionError: string | null }>(
          ["workspace-draft", userId],
          (now) => now && { ...now, actionError: actionErrorMessage(failure) },
        );
    },
  });

  const setAnswer = (index: number, change: (now: string) => string) =>
    update((now) => {
      const next = [...now.answers];
      next[index] = change(next[index] ?? "").slice(0, MAX_ANSWER);
      // Keep the questions with their answers, so both survive leaving the page.
      return { answers: next, questions };
    });
  const speech = useSpeech();

  const go = (to: number) => {
    speech.stop();
    setError(null);
    if (questions && to >= questions.length) update({ step: "review", questions });
    else update({ step: "ask", current: to, questions });
  };

  // A new question or step replaces the heading; move focus there with it.
  const place = `${step}:${current}:${!!question}`;
  const shown = useRef(place);
  useEffect(() => {
    if (shown.current === place) return;
    shown.current = place;
    heading.current?.focus();
  }, [place]);

  useEffect(() => {
    if (!told) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [told]);

  function submitTopic(event: FormEvent) {
    event.preventDefault();
    const cleaned = topic.trim();
    if (cleaned.length < 3) {
      setError("Write a topic with at least 3 characters.");
      return;
    }
    setError(null);
    // After a clarification the answers still fit, so go straight back to the review.
    const kept = draft.questions !== null && told > 0;
    update({
      topic: cleaned,
      clarification: null,
      step: kept ? "review" : "ask",
      ...(kept ? {} : { questions: null, answers: [], current: 0 }),
    });
  }

  const title = (text: string) => (
    <h1 ref={heading} tabIndex={-1} className="poster-title outline-hidden">
      {text}
    </h1>
  );

  return (
    <main className="poster story">
      <header className="story-header">
        <Link href="/" aria-label="SearchScribe home">
          <BrandLogo />
        </Link>
        <Link href="/dashboard" className="poster-link">
          All posts
        </Link>
      </header>
      <div className="story-panels">
        <section className="story-ask">
          {write.isPending ? (
            <div role="status">
              {title("Writing your post")}
              <p className="story-lead">
                We&apos;re reading sources and building the post around your story. This
                can take up to two minutes. Keep this page open.
              </p>
              <Spinner className="h-8 w-8" />
            </div>
          ) : step === "topic" ? (
            <form onSubmit={submitTopic} noValidate>
              {title("What's your next post about?")}
              <p className="story-lead">
                We&apos;ll ask three quick questions first, so the post has something only
                you could write.
              </p>
              {draft.clarification && (
                <p role="status" className="poster-note mb-4">
                  <strong>One detail before we write:</strong> {draft.clarification}
                </p>
              )}
              <label htmlFor="story-topic" className="poster-label">
                Topic
              </label>
              <input
                id="story-topic"
                className="poster-input"
                maxLength={500}
                value={topic}
                placeholder="A weekend in Munnar"
                onChange={(event) => update({ topic: event.target.value })}
              />
              <div className="story-actions">
                <button type="submit" className="poster-button">
                  {told ? "Back to my story" : "Ask me"}
                </button>
              </div>
            </form>
          ) : step === "ask" && loaded.isError && !questions ? (
            <div role="alert">
              {title("We couldn't get your questions")}
              <p className="story-lead">{actionErrorMessage(loaded.error)}</p>
              <div className="story-actions">
                <button
                  type="button"
                  className="poster-button"
                  onClick={() => void loaded.refetch()}
                >
                  Try again
                </button>
                <Link href="/dashboard" className="poster-link self-center">
                  Back to all posts
                </Link>
              </div>
            </div>
          ) : step === "ask" && !question ? (
            <div role="status">
              {title("Thinking of good questions")}
              <p className="story-lead">For “{topic}”</p>
              <Spinner className="h-8 w-8" />
            </div>
          ) : step === "ask" && question && questions ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                go(current + 1);
              }}
            >
              <p className="font-bold">
                Question {current + 1} of {questions.length}
              </p>
              {title(question.question)}
              <p className="story-lead">{question.why}</p>
              <label htmlFor="story-answer" className="sr-only">
                Your answer
              </label>
              <textarea
                id="story-answer"
                className="story-answer"
                rows={5}
                maxLength={MAX_ANSWER}
                value={answers[current] ?? ""}
                placeholder="Write it the way you'd tell a friend. Any language is fine."
                onChange={(event) => setAnswer(current, () => event.target.value)}
              />
              {speech.supported && (
                <div className="story-speech">
                  <button
                    type="button"
                    className="poster-button is-line"
                    onClick={() =>
                      speech.listening
                        ? speech.stop()
                        : speech.start(spoken, (heard) =>
                            setAnswer(current, (now) =>
                              [now.trim(), heard].filter(Boolean).join(" "),
                            ),
                          )
                    }
                  >
                    {speech.listening ? (
                      <Square aria-hidden className="h-5 w-5" />
                    ) : (
                      <Mic aria-hidden className="h-5 w-5" />
                    )}
                    {speech.listening ? "Stop listening" : "Speak instead"}
                  </button>
                  <label>
                    <span className="sr-only">Language you speak</span>
                    <select
                      value={spoken}
                      disabled={speech.listening}
                      onChange={(event) => setSpoken(event.target.value)}
                    >
                      <option value="en-IN">English or Hinglish</option>
                      <option value="hi-IN">हिन्दी</option>
                    </select>
                  </label>
                  <p>Your browser turns your speech into text.</p>
                </div>
              )}
              {speech.error && (
                <p role="alert" className="poster-error">
                  {speech.error}
                </p>
              )}
              <div className="story-actions">
                <button type="submit" className="poster-button">
                  {current + 1 === questions.length ? "Finish my story" : "Next question"}
                </button>
                {!answers[current]?.trim() && (
                  <button
                    type="button"
                    className="poster-button is-line"
                    onClick={() => go(current + 1)}
                  >
                    Skip
                  </button>
                )}
                {current > 0 && (
                  <button
                    type="button"
                    className="poster-link self-center"
                    onClick={() => go(current - 1)}
                  >
                    Back
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div>
              {title(told ? "Your story is ready" : "No story yet")}
              <p className="story-lead">
                {told
                  ? "We'll write the post around it and look up the facts that go with it."
                  : "You can still get a post from research alone. One answer would make it yours."}
              </p>
              {recovery.pendingKey || recovery.notice ? (
                <div role="status" className="poster-note mb-4">
                  <p>
                    {recovery.notice ??
                      "An earlier post may still be on its way. Check it before you start another."}
                  </p>
                  {recovery.pendingKey && (
                    <button
                      type="button"
                      className="poster-link mt-2"
                      disabled={recovery.checking}
                      onClick={async () => {
                        const id = await recovery.check();
                        if (id) openArticle(id);
                      }}
                    >
                      {recovery.checking ? "Checking…" : "Check now"}
                    </button>
                  )}
                </div>
              ) : null}
              {told > 0 && (
                <fieldset className="story-languages">
                  <legend className="poster-label">Write the post in</legend>
                  {LANGUAGES.map(({ value, label }) => (
                    <label key={value}>
                      <input
                        type="radio"
                        name="post-language"
                        value={value}
                        checked={language === value}
                        onChange={() => update({ language: value })}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="story-actions">
                <button
                  type="button"
                  className="poster-button is-red"
                  disabled={!!recovery.pendingKey}
                  onClick={() => {
                    setError(null);
                    write.mutate();
                  }}
                >
                  {told ? "Write my post" : "Write without my story"}
                </button>
                <button
                  type="button"
                  className="poster-button is-line"
                  onClick={() => go(0)}
                >
                  {told ? "Change my answers" : "Answer a question"}
                </button>
              </div>
              <p className="poster-hint">This uses one of today&apos;s drafts.</p>
            </div>
          )}
          {error && !write.isPending && (
            <p role="alert" className="poster-error mt-4">
              {error}
            </p>
          )}
        </section>

        <section className="story-so-far" aria-label="Your story so far">
          <h2>{topic.trim() || "Your next post"}</h2>
          {questions?.map((item, i) =>
            answers[i]?.trim() ? (
              <div key={item.question} className="story-told">
                <p className="font-bold">{item.question}</p>
                <p className="own-line">{answers[i]}</p>
              </div>
            ) : null,
          )}
          <p className="story-count">
            {told ? (
              <>
                <strong>
                  {told} {told === 1 ? "part" : "parts"} of this post can&apos;t be found
                  anywhere else.
                </strong>{" "}
                {told === 1 ? "It" : "They"}&apos;ll be marked in the post, so you can
                check {told === 1 ? "it" : "them"}.
              </>
            ) : (
              <>
                <strong>Right now, anyone could write this post.</strong> Answer one
                question to change that.
              </>
            )}
          </p>
        </section>
      </div>
    </main>
  );
}
