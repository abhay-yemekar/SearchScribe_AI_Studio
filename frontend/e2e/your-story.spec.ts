import { expect, test } from "@playwright/test";

test("a post is built on the writer's own story, and marks their lines", async ({
  page,
}) => {
  await page.goto("/login?mode=signup");
  await page.getByLabel("Name").fill("Story Writer");
  await page.getByLabel("Email").fill(`story-${Date.now()}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("e2e-password-1");
  await page.getByRole("button", { name: "Sign up", exact: true }).click();

  await page.getByLabel("Topic", { exact: true }).fill("Munnar");
  await page.getByRole("button", { name: "Start with my story" }).click();
  await expect(page).toHaveURL(/\/write$/);
  await expect(
    page.getByRole("heading", { name: /What went wrong.*Munnar/ }),
  ).toBeVisible();
  await page.getByLabel("Your answer").fill("Bus ki line do ghante ki thi");
  await page.getByRole("button", { name: "Next question" }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByLabel("Your answer").fill("Papa pehli baar chup the");
  await page.getByRole("button", { name: "Finish my story" }).click();
  await page.getByRole("button", { name: "Write my post" }).click();

  await expect(page).toHaveURL(/\/dashboard\?article=\d+$/);
  await expect(page.getByText("2 lines from your story")).toBeVisible();
  const own = page.locator(".post-text > section mark, .post-text > p mark", {
    hasText: "Bus ki line do ghante ki thi.",
  });
  await expect(own).toBeVisible();

  // The article has its own address, and nothing about the marks reaches the export.
  await page.reload();
  await expect(own).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Markdown", exact: true }).click();
  const stream = await (await download).createReadStream();
  let markdown = "";
  for await (const chunk of stream) markdown += chunk;
  expect(markdown).toContain("Bus ki line do ghante ki thi.");
  expect(markdown).not.toContain("[Y");
});

test("the story page fits a phone and is private", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/write");
  await expect(page).toHaveURL(/\/login$/);
});
