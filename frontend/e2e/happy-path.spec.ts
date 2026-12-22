import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const uniqueEmail = () =>
  `e2e-${Date.now()}-${Math.floor(Math.random() * 10000)}@test.dev`;

test.describe("SearchScribe happy path (mock AI provider)", () => {
  test("signup -> generate -> edit SEO -> export -> rewrite -> restore -> logout", async ({
    page,
  }) => {
    const email = uniqueEmail();

    // --- Landing / signup ---
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /start with a thought/i }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: /start writing/i })
      .first()
      .click();
    await page.getByLabel("Name").fill("E2E Tester");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("e2e-password-1");
    await page.getByRole("button", { name: /^Sign up$/ }).click();

    // --- Dashboard (session restored via refresh cookie) ---
    await expect(page.getByText("Hi, E2E Tester")).toBeVisible({ timeout: 15_000 });

    // --- Generate ---
    await page.getByLabel("Topic / search query").fill("Weekend trips from Pune");
    await page.getByRole("button", { name: /generate/i }).click();
    await expect(page.getByRole("heading", { name: /practical guide/i })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/words/)).toBeVisible();

    // --- SEO tab ---
    await page.getByRole("tab", { name: /seo metadata/i }).click();
    await expect(page.getByText(/SEO Title/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Keywords", exact: true })).toBeVisible();
    await page.getByRole("button", { name: /edit seo/i }).click();
    await page.getByLabel(/seo title/i).fill("Weekend trips from Pune: editor pick");
    await page.getByRole("button", { name: /save version/i }).click();
    await expect(page.getByText("Weekend trips from Pune: editor pick")).toBeVisible({
      timeout: 15_000,
    });

    // --- HTML preview tab ---
    await page.getByRole("tab", { name: /html preview/i }).click();
    await expect(
      page.frameLocator("iframe").getByRole("heading", { level: 1 }).first(),
    ).toBeVisible();

    // Export the actual edited document, including its provenance warning.
    const downloaded = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download HTML", exact: true })
      .first()
      .click();
    const download = await downloaded;
    expect(download.suggestedFilename()).toMatch(/\.html$/);
    const downloadedPath = await download.path();
    expect(downloadedPath).not.toBeNull();
    const html = await readFile(downloadedPath!, "utf8");
    expect(html).toContain("Weekend trips from Pune: editor pick");
    expect(html).toContain("Unresearched draft");
    expect(html).not.toMatch(/<script\b/i);

    // --- Rewrite ---
    await page.getByRole("button", { name: /^Rewrite$/ }).click();
    // The workspace ignores tab clicks while an action runs, so wait for v3 first.
    await expect(
      page
        .getByRole("complementary", { name: "Article navigation" })
        .getByRole("button", { name: / v3 / }),
    ).toBeVisible({ timeout: 30_000 });
    await page.getByRole("tab", { name: /versions/i }).click();
    await expect(page.getByText("Version 3")).toBeVisible();

    // --- Restore version 1 ---
    await page
      .getByRole("listitem")
      .filter({ hasText: "Version 1" })
      .getByRole("button", { name: /restore/i })
      .click();
    await expect(page.getByText("Version 4")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Restored/)).toBeVisible();

    // --- Logout ---
    await page.getByRole("button", { name: /logout/i }).click();
    await expect(
      page.getByRole("heading", { name: /start with a thought/i }),
    ).toBeVisible({
      timeout: 15_000,
    });

    // Dashboard is protected after logout.
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Back to work" })).toBeVisible({
      timeout: 15_000,
    });
  });
});
