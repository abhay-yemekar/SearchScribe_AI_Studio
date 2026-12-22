import { expect, test } from "@playwright/test";
import { openActions, openPost } from "./workspace";

test("the workspace works on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login?mode=signup");
  await page.getByLabel("Name").fill("Mobile Tester");
  await page.getByLabel("Email").fill(`mobile-${Date.now()}@test.dev`);
  await page.getByLabel("Password", { exact: true }).fill("e2e-password-1");
  await page.getByRole("button", { name: /^Sign up$/ }).click();

  await expect(page.getByText("No posts yet.", { exact: false })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "New post" }).click();
  const topic = page.getByLabel("Topic", { exact: true });
  await expect(topic).toBeFocused();
  await topic.fill("Growing mint");
  await page.getByRole("button", { name: "Quick draft" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Growing mint/ })).toBeFocused(
    {
      timeout: 30_000,
    },
  );

  const exports = page.getByRole("group", { name: "Export article" });
  await expect(exports).toBeHidden();
  await expect((await openActions(page)).getByRole("button").first()).toBeEnabled();

  await page.getByRole("button", { name: "New post" }).click();
  await expect(topic).toBeFocused();
  await openPost(page, "Growing mint");
  await expect(page.getByRole("button", { name: "Edit post" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
});

test("posts can be searched", async ({ page }) => {
  const signup = await page.request.post("/api/v1/auth/signup", {
    data: {
      name: "Search Tester",
      email: `search-${Date.now()}@test.dev`,
      password: "local-search-password-1",
    },
  });
  const headers = { Authorization: `Bearer ${(await signup.json()).access_token}` };
  for (const query of ["Munnar tea gardens", "Pune in the rain"])
    await page.request.post("/api/v1/articles", { headers, data: { query } });
  await page.goto("/dashboard");
  const rows = page.getByRole("region", { name: "Your posts" }).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await page.getByLabel("Search your posts").fill("tea munnar");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Munnar tea gardens");
  await page.getByLabel("Search your posts").fill("desert");
  await expect(page.getByText("No posts match “desert”.")).toBeVisible();
});
