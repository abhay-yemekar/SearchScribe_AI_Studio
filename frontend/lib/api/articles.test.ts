import { afterEach, describe, expect, it, vi } from "vitest";

import { generateArticle, restoreVersion } from "./articles";
import { clearAccessToken, setAccessToken } from "@/lib/auth/token-store";

describe("restoreVersion", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearAccessToken();
  });

  it("sends the version being viewed so a newer one is refused instead of overwritten", async () => {
    setAccessToken("token-1", 900);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(restoreVersion(5, 2, 3)).rejects.toBeTruthy();

    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/v1/articles/5/versions/2/restore");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ base_version: 3 });
  });
});

describe("generateArticle", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    clearAccessToken();
  });

  async function bodySent(zone: string | undefined, ...args: unknown[]) {
    setAccessToken("token-1", 900);
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(Intl, "DateTimeFormat").mockReturnValue({
      resolvedOptions: () => ({ timeZone: zone }),
    } as unknown as Intl.DateTimeFormat);
    await expect(
      generateArticle("Balcony tomatoes", "key-0123456789abcdef", ...(args as [])),
    ).rejects.toBeTruthy();
    return JSON.parse(fetchMock.mock.calls[0][1].body);
  }

  it("sends the time zone, so the research fits the readers' country", async () => {
    expect(await bodySent("Asia/Kolkata")).toEqual({
      query: "Balcony tomatoes",
      time_zone: "Asia/Kolkata",
    });
    const story = [{ question: "Where?", answer: "Pune" }];
    expect(await bodySent("America/Argentina/Buenos_Aires", story, "hindi")).toEqual({
      query: "Balcony tomatoes",
      story,
      language: "hindi",
      time_zone: "America/Argentina/Buenos_Aires",
    });
  });

  it.each([undefined, "", "+05:30", "<script>"])(
    "leaves out a time zone the server would refuse (%s)",
    async (zone) => {
      expect(await bodySent(zone)).toEqual({ query: "Balcony tomatoes" });
    },
  );
});
