import { expect, type Page } from "@playwright/test";

/** The list of posts, opened from wherever the workspace is. */
export async function postList(page: Page) {
  const list = page.getByRole("region", { name: "Your posts" });
  const allPosts = page.getByRole("button", { name: "All posts", exact: true });
  await expect(allPosts).toBeEnabled();
  if (!(await list.isVisible())) await allPosts.click();
  return list;
}

export function postRow(page: Page, words: string) {
  return page
    .getByRole("region", { name: "Your posts" })
    .getByRole("button", { name: new RegExp(`^(?!Delete ).*${words}`, "i") });
}

export async function openPost(page: Page, words: string) {
  await postList(page);
  await postRow(page, words).click();
}

/** The text of the open post: beside its details when wide, in a tab when narrow. */
export async function postText(page: Page) {
  await expect(page.getByRole("tablist")).toBeVisible();
  const tab = page.getByRole("tab", { name: "Post", exact: true });
  if (await tab.isVisible()) {
    await tab.click();
    return page.getByRole("tabpanel", { name: "Post", exact: true });
  }
  return page.getByRole("region", { name: "Post", exact: true });
}

/** On narrow screens exports and rewrites are in a menu. */
export async function openActions(page: Page) {
  const menu = page.getByText("Export and more", { exact: true });
  const exports = page.getByRole("group", { name: "Export article" });
  if (!(await exports.isVisible()) && (await menu.isVisible())) await menu.click();
  return exports;
}
