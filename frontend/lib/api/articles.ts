"use client";

import { apiFetch } from "./client";
import {
  articleDetailSchema,
  articleListSchema,
  rewriteStylesSchema,
  storyQuestionsSchema,
  versionListSchema,
  type ArticleDetail,
  type ArticleContent,
  type ArticleList,
  type RewriteStyles,
  type VersionList,
  type Seo,
  photoSearchSchema,
  type PhotoChoice,
} from "./schemas";

export type PostLanguage = "english" | "hindi" | "hinglish";

/** Tells the research which country's seasons, prices and rules fit; never a location. */
function timeZone(): string | undefined {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(zone) ? zone : undefined;
  } catch {
    return undefined;
  }
}

export async function generateArticle(
  query: string,
  requestKey: string = crypto.randomUUID(),
  story: { question: string; answer: string }[] = [],
  /** Answers may be in another language than the post, so a story draft says which. */
  language?: PostLanguage,
): Promise<ArticleDetail> {
  const payload = await apiFetch<unknown>("/api/v1/articles", {
    method: "POST",
    headers: { "Idempotency-Key": requestKey },
    body: JSON.stringify({
      query,
      ...(story.length ? { story, language } : {}),
      time_zone: timeZone(),
    }),
  });
  return articleDetailSchema.parse(payload);
}

/** Questions about the writer's own experience of a topic. */
export async function fetchStoryQuestions(query: string) {
  const payload = await apiFetch<unknown>("/api/v1/articles/story-questions", {
    method: "POST",
    body: JSON.stringify({ query }),
  });
  return storyQuestionsSchema.parse(payload);
}

export async function listArticles(
  limit: number,
  cursor?: string | null,
  search = "",
): Promise<ArticleList> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (search) params.set("q", search);
  if (cursor) params.set("cursor", cursor);
  const payload = await apiFetch<unknown>(`/api/v1/articles?${params}`);
  return articleListSchema.parse(payload);
}

export async function getArticle(id: number): Promise<ArticleDetail> {
  const payload = await apiFetch<unknown>(`/api/v1/articles/${id}`);
  return articleDetailSchema.parse(payload);
}

export async function renameArticle(id: number, title: string): Promise<ArticleDetail> {
  const payload = await apiFetch<unknown>(`/api/v1/articles/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
  return articleDetailSchema.parse(payload);
}

export async function saveArticle(
  id: number,
  baseVersion: number,
  content: ArticleContent,
  seo: Seo,
): Promise<ArticleDetail> {
  const payload = await apiFetch<unknown>(`/api/v1/articles/${id}/content`, {
    method: "PUT",
    body: JSON.stringify({ base_version: baseVersion, content, seo }),
  });
  return articleDetailSchema.parse(payload);
}

/** `keepalive` lets the request finish while the page is closing. */
export async function deleteArticle(
  id: number,
  options?: { keepalive?: boolean },
): Promise<void> {
  await apiFetch<void>(`/api/v1/articles/${id}`, {
    method: "DELETE",
    keepalive: options?.keepalive,
  });
}

export async function duplicateArticle(id: number): Promise<ArticleDetail> {
  const payload = await apiFetch<unknown>(`/api/v1/articles/${id}/duplicate`, {
    method: "POST",
  });
  return articleDetailSchema.parse(payload);
}

export async function rewriteArticle(
  id: number,
  style: string,
  requestKey: string = crypto.randomUUID(),
): Promise<ArticleDetail> {
  const payload = await apiFetch<unknown>(`/api/v1/articles/${id}/rewrite`, {
    method: "POST",
    headers: { "Idempotency-Key": requestKey },
    body: JSON.stringify({ style }),
  });
  return articleDetailSchema.parse(payload);
}

export async function listVersions(id: number): Promise<VersionList> {
  const payload = await apiFetch<unknown>(`/api/v1/articles/${id}/versions`);
  return versionListSchema.parse(payload);
}

/** `baseVersion` is the version on screen; a newer one makes the API answer 409. */
export async function restoreVersion(
  id: number,
  version: number,
  baseVersion: number,
): Promise<ArticleDetail> {
  const payload = await apiFetch<unknown>(
    `/api/v1/articles/${id}/versions/${version}/restore`,
    { method: "POST", body: JSON.stringify({ base_version: baseVersion }) },
  );
  return articleDetailSchema.parse(payload);
}

export async function fetchRewriteStyles(): Promise<RewriteStyles> {
  const payload = await apiFetch<unknown>("/api/v1/articles/rewrite-styles");
  return rewriteStylesSchema.parse(payload);
}

export async function searchArticlePhotos(id: number, query: string) {
  const params = new URLSearchParams({ query });
  return photoSearchSchema.parse(
    await apiFetch<unknown>(`/api/v1/articles/${id}/photos?${params}`),
  );
}

export async function saveArticlePhotos(
  id: number,
  baseVersion: number,
  photos: PhotoChoice[],
) {
  return articleDetailSchema.parse(
    await apiFetch<unknown>(`/api/v1/articles/${id}/photos`, {
      method: "PUT",
      body: JSON.stringify({ base_version: baseVersion, photos }),
    }),
  );
}
