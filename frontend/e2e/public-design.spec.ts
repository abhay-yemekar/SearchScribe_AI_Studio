import { expect, test } from "@playwright/test";

const noSidewaysScroll = () => document.documentElement.scrollWidth <= innerWidth;

test("the home page works before its scripts load, and keeps the topic out of the address", async ({
  page,
}) => {
  let releaseScripts!: () => void;
  const scriptsReady = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route(/\/_next\/static\/.*\.js(?:\?.*)?$/, async (route) => {
    await scriptsReady;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await page.getByLabel("What's your next post about?").fill("A private topic");
  await page.getByRole("button", { name: "Start writing", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?mode=signup$/);
  releaseScripts();
  await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
});

test("a topic typed on the home page waits in the workspace after signing up", async ({
  page,
}) => {
  const addresses: string[] = [];
  page.on("framenavigated", (frame) => addresses.push(frame.url()));
  await page.goto("/");
  await page.getByLabel("What's your next post about?").fill("Methi in pots");
  await page.getByRole("button", { name: "Start writing", exact: true }).click();
  await expect(page.getByText("We kept your topic: Methi in pots")).toBeVisible();
  await page.getByLabel("Name").fill("Topic Tester");
  await page.getByLabel("Email").fill(`topic-${Date.now()}@test.dev`);
  await page.getByLabel("Password", { exact: true }).fill("e2e-password-1");
  await page.getByRole("button", { name: /^Sign up$/ }).click();
  const topic = page.getByLabel("Topic", { exact: true });
  await expect(topic).toHaveValue("Methi in pots");
  await page.reload();
  await expect(topic).toHaveValue("");
  expect(addresses.filter((address) => /methi/i.test(address))).toEqual([]);
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1366, height: 768 },
]) {
  test(`the home page asks for a topic on the first screen at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Write it. Check it. Post it.",
    );
    await expect(
      page.getByRole("button", { name: "Start writing", exact: true }),
    ).toBeInViewport({ ratio: 1 });
    await expect(page.getByText("SearchScribe", { exact: false }).first()).toBeVisible();
    expect(await page.evaluate(noSidewaysScroll)).toBe(true);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
  });
}

for (const width of [320, 390, 1366]) {
  test(`every public page fits ${width}px and can be left by keyboard`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const route of ["/how-it-works", "/example", "/privacy", "/no-such-page"]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      expect(await page.evaluate(noSidewaysScroll), route).toBe(true);
      await expect(
        page.getByRole("link", { name: "Start writing", exact: true }).first(),
      ).toHaveAttribute("href", "/login?mode=signup");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#main-content$/);
    }
  });
}

test("an address that doesn't exist answers 404 and offers a way on", async ({
  page,
}) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "This page isn't here",
  );
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("an old link to the features page opens how it works", async ({ page }) => {
  await page.goto("/features#today");
  await expect(page).toHaveURL(/\/how-it-works#today$/);
  await expect(page.getByRole("heading", { name: "Works today" })).toBeVisible();
});
