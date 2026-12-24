"use client";

/**
 * A topic typed on the home page, kept while the writer signs up or logs in. It stays in
 * this tab and is forgotten as soon as the workspace has it.
 */
const KEY = "searchscribe:topic";
const MAX_TOPIC = 500;

export function keepTopic(topic: string) {
  try {
    sessionStorage.setItem(KEY, topic.trim().slice(0, MAX_TOPIC));
  } catch {
    // Storage can be blocked. The writer types the topic once more.
  }
}

export function keptTopic(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function forgetTopic() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept either.
  }
}
