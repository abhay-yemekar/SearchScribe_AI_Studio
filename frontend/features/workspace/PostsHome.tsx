"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import PosterArt from "@/components/poster/PosterArt";
import { Spinner } from "@/components/shared/States";
import RequestStatus from "./RequestStatus";
import type { Workspace } from "./useWorkspace";

const SEARCH_DELAY_MS = 250;

export default function PostsHome({ workspace }: { workspace: Workspace }) {
  return (
    <>
      <div className="home-blocks">
        <TopicForm workspace={workspace} />
        <Welcome workspace={workspace} />
      </div>
      <RequestStatus workspace={workspace} />
      <PostList workspace={workspace} />
    </>
  );
}

function TopicForm({ workspace }: { workspace: Workspace }) {
  const { topic, topicRef, busy, writing, recovery, handleStory, handleGenerate } =
    workspace;
  if (writing)
    return (
      <section className="home-topic" role="status">
        <h1 className="poster-title">Writing your post</h1>
        <p className="story-lead">
          We&apos;re reading sources and writing. This can take up to two minutes. The
          post appears here when it&apos;s done.
        </p>
        <Spinner className="h-8 w-8" />
      </section>
    );
  return (
    <form
      className="home-topic"
      onSubmit={(event) => {
        event.preventDefault();
        handleStory();
      }}
    >
      <h1 className="poster-title">What&apos;s your next post about?</h1>
      {topic.clarification ? (
        <p id="topic-clarification" role="status" className="poster-note mb-4">
          <strong>One detail before we write:</strong> {topic.clarification} Add it to
          your topic, then try again.
        </p>
      ) : null}
      <label htmlFor="topic" className="sr-only">
        Topic
      </label>
      <input
        id="topic"
        ref={topicRef}
        className="poster-input"
        maxLength={500}
        value={topic.value}
        placeholder="Things to do in Pune"
        aria-describedby={topic.clarification ? "topic-clarification" : "topic-help"}
        onChange={(event) => topic.set(event.target.value)}
      />
      <div className="story-actions">
        <button type="submit" className="poster-button" disabled={busy}>
          Start with my story
        </button>
        <button
          type="button"
          className="poster-button is-line"
          disabled={busy || !!recovery.pendingKey}
          onClick={handleGenerate}
        >
          Quick draft
        </button>
      </div>
      <p id="topic-help" className="poster-hint">
        Your story asks three questions, so the post has something only you could write. A
        quick draft uses research alone.
      </p>
    </form>
  );
}

function Welcome({ workspace }: { workspace: Workspace }) {
  const { user, posts, busy, openPost } = workspace;
  const latest = posts.search
    ? undefined
    : [...posts.items].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  return (
    <section className="home-welcome">
      <PosterArt className="home-art" />
      <div>
        <p>Hi, {user?.name}</p>
        {latest ? (
          <button
            type="button"
            className="poster-link"
            disabled={busy}
            onClick={() => openPost(latest.id)}
          >
            Keep going with “{latest.title}”
          </button>
        ) : null}
      </div>
    </section>
  );
}

function PostList({ workspace }: { workspace: Workspace }) {
  const { posts, busy, remove, openPost, deletePost } = workspace;
  const { query, search, setSearch } = posts;
  const [words, setWords] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(words.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [words, setSearch]);
  const deleting = remove.isPending ? remove.variables : null;
  const empty = !!query.data && posts.items.length === 0;

  return (
    <section className="home-posts" aria-labelledby="posts-title">
      <div className="home-posts-head">
        <h2 id="posts-title">Your posts</h2>
        {empty && !words && !search ? null : (
          <>
            <label htmlFor="post-search" className="sr-only">
              Search your posts
            </label>
            <input
              id="post-search"
              type="search"
              className="poster-input"
              maxLength={100}
              placeholder="Search your posts"
              value={words}
              onChange={(event) => setWords(event.target.value)}
            />
          </>
        )}
      </div>
      {query.isLoading ? (
        <p role="status" className="flex items-center gap-3">
          <Spinner /> Loading your posts…
        </p>
      ) : null}
      {query.isError ? (
        <div role="alert" className="poster-note is-problem">
          <p>We couldn&apos;t load your posts. {(query.error as Error).message}</p>
          <button
            type="button"
            className="poster-link mt-2"
            onClick={() => void query.refetch()}
          >
            Try again
          </button>
        </div>
      ) : null}
      {!query.data ? null : empty ? (
        <p role="status">
          {search
            ? `No posts match “${search}”.`
            : "No posts yet. Your first one starts above."}
        </p>
      ) : (
        <ul className="post-rows" aria-busy={query.isPlaceholderData}>
          {posts.items.map((post) => (
            <li key={post.id}>
              <button
                type="button"
                className="post-open"
                disabled={busy}
                onClick={() => openPost(post.id)}
              >
                <span className="post-title">{post.title}</span>{" "}
                <span className="post-meta">
                  v{post.current_version} <span>{post.query}</span>{" "}
                  <span>Edited {new Date(post.updated_at).toLocaleDateString()}</span>
                </span>
              </button>
              <button
                type="button"
                className="post-delete"
                aria-label={`Delete ${post.title}`}
                disabled={busy || deleting === post.id}
                onClick={() => deletePost(post)}
              >
                {deleting === post.id ? (
                  <Spinner />
                ) : (
                  <Trash2 aria-hidden className="h-5 w-5" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.hasNextPage && !query.isLoading ? (
        <button
          type="button"
          className="poster-button is-line is-small mt-6"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Loading…" : "Show more"}
        </button>
      ) : null}
    </section>
  );
}
