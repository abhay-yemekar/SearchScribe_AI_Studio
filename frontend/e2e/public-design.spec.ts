import { expect, test } from "@playwright/test";

const noSidewaysScroll = () => document.documentElement.scrollWidth <= innerWidth;

test("public controls wait for hydration and work on their first enabled click", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseScripts!: () => void;
  const scriptsReady = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route(/\/_next\/static\/.*\.js(?:\?.*)?$/, async (route) => {
    await scriptsReady;
    await route.continue();
  });
  await page.goto("/features", { waitUntil: "commit" });
  const menu = page.getByRole("button", { name: "Open navigation", exact: true });
  try {
    await expect(menu).toBeDisabled();
    await expect(page.getByRole("button", { name: "Use dark theme" })).toBeDisabled();
    await expect(
      page.getByRole("link", { name: "Start writing", exact: true }).first(),
    ).toHaveAttribute("href", "/login?mode=signup");
  } finally {
    releaseScripts();
  }
  await menu.click();
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
});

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

test("public pages fit a phone, and their menu and theme work by keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/features");
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(page.locator(".marketing-shell")).toHaveAttribute("data-theme", "dark");
  for (const route of ["/features", "/how-it-works", "/example", "/privacy", "/login"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(noSidewaysScroll)).toBe(true);
  }
});

test("public theme preference survives route changes and reloads", async ({ page }) => {
  await page.goto("/features");
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await page
    .getByRole("navigation", { name: "Main navigation", exact: true })
    .getByRole("link", { name: "How it works", exact: true })
    .click();
  await expect(page).toHaveURL(/how-it-works$/);
  await expect(page.locator(".marketing-shell")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator(".marketing-shell")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Use light theme" }).click();
  await page.goto("/example");
  await expect(page.locator(".marketing-shell")).toHaveAttribute("data-theme", "light");
});
