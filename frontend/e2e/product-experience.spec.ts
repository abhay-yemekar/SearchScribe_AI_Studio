import { expect, test } from "@playwright/test";

const api = process.env.E2E_API_URL ?? "";
if (api && !/^http:\/\/127\.0\.0\.1:\d+$/.test(api))
  throw new Error("Use an isolated loopback API.");

test.beforeEach(async ({ page }) => {
  if (api)
    await page.route("**/api/v1/**", async (route) => {
      const url = new URL(route.request().url());
      await route.fulfill({
        response: await route.fetch({ url: `${api}${url.pathname}${url.search}` }),
      });
    });
});

test("one refresh restores the profile and public navigation reuses it", async ({
  page,
}) => {
  const email = `product-${Date.now()}@test.dev`;
  const signup = await page.request.post(`${api}/api/v1/auth/signup`, {
    data: {
      name: "Demo Writer",
      email,
      password: "local-product-demo-1",
    },
  });
  expect(signup.status()).toBe(201);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (/\/auth\/(me|refresh)$/.test(new URL(request.url()).pathname))
      requests.push(new URL(request.url()).pathname);
  });
  let releaseRefresh!: () => void;
  const waiting = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });
  await page.route("**/api/v1/auth/refresh", async (route) => {
    await waiting;
    await route.fallback();
  });
  await page.goto("/dashboard");
  try {
    await expect(
      page.getByRole("heading", { name: "Opening your workspace", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "SearchScribe home", exact: true }),
    ).toBeVisible();
  } finally {
    releaseRefresh();
  }
  await expect(
    page.getByRole("heading", { name: "Your posts", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "SearchScribe home", exact: true }).click();
  await page.getByRole("link", { name: "How it works", exact: true }).first().click();
  await page.getByRole("link", { name: "Your posts", exact: true }).first().click();
  await expect(
    page.getByRole("heading", { name: "Your posts", exact: true }),
  ).toBeVisible();
  expect(requests.filter((value) => value.endsWith("/refresh"))).toHaveLength(1);
  expect(requests.filter((value) => value.endsWith("/me"))).toHaveLength(0);
});
