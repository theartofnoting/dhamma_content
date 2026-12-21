import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  commitFileToGitHub,
  fetchArchiveStoreFromGitHub,
  publishArchiveStoreToGitHub,
  resetGitHubAdminCaches,
} from "./githubAdmin.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  resetGitHubAdminCaches();
});

describe("githubAdmin SHA conflict recovery & write serialization", () => {
  it("recovers automatically from HTTP 409 SHA mismatch using cache-busted live SHA lookup", async () => {
    let currentRemoteSha = "sha-v1";
    let putCalls = 0;
    const seenCacheModes: Array<RequestCache | undefined> = [];

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      seenCacheModes.push(init?.cache);

      if (!init?.method || init.method === "GET") {
        assert.ok(url.includes("_ts="), "GET SHA lookup must be cache-busted");
        return new Response(JSON.stringify({ sha: currentRemoteSha }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (init.method === "PUT") {
        putCalls++;
        const body = JSON.parse(String(init.body)) as { sha?: string };
        // Simulate remote SHA advancing right before our first PUT
        if (putCalls === 1) {
          currentRemoteSha = "sha-v2";
          return new Response(
            JSON.stringify({
              message: `public/content/archive.json does not match ${body.sha}`,
            }),
            { status: 409, headers: { "Content-Type": "application/json" } }
          );
        }

        assert.equal(body.sha, "sha-v2");
        currentRemoteSha = "sha-v3";
        return new Response(
          JSON.stringify({
            content: {
              sha: currentRemoteSha,
              html_url: "https://github.com/org/repo/blob/main/public/content/archive.json",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("unexpected", { status: 500 });
    }) as typeof fetch;

    const result = await commitFileToGitHub({
      token: "test-token",
      target: { owner: "org", repo: "repo", branch: "main" },
      filePath: "public/content/archive.json",
      base64Content: "e30=",
      commitMessage: "Update Sayadaw name",
    });

    assert.equal(putCalls, 2);
    assert.equal(result.sha, "sha-v3");
    assert.ok(seenCacheModes.every((mode) => mode === "no-store"));
  });

  it("serializes two concurrent archive saves so the second save uses the fresh SHA from the first", async () => {
    let remoteSha = "sha-initial";
    const usedPutShas: Array<string | undefined> = [];

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (!init?.method || init.method === "GET") {
        return new Response(JSON.stringify({ sha: remoteSha }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (init.method === "PUT") {
        const body = JSON.parse(String(init.body)) as { sha?: string };
        usedPutShas.push(body.sha);
        if (body.sha !== remoteSha) {
          return new Response(
            JSON.stringify({ message: "SHA conflict" }),
            { status: 409, headers: { "Content-Type": "application/json" } }
          );
        }
        // Small async delay to simulate network latency
        await new Promise((r) => setTimeout(r, 15));
        remoteSha = remoteSha === "sha-initial" ? "sha-after-1" : "sha-after-2";
        return new Response(
          JSON.stringify({ content: { sha: remoteSha } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("unexpected", { status: 500 });
    }) as typeof fetch;

    const baseArchive = {
      version: 2,
      updatedAt: "",
      lineages: [],
      sayadaws: [],
      discourseMeta: {},
      tips: [],
      events: [],
      formTabs: [],
    };

    const target = { owner: "org", repo: "repo", branch: "main" };
    await Promise.all([
      publishArchiveStoreToGitHub({
        token: "test-token",
        target,
        archive: baseArchive,
        commitMessage: "Save 1",
      }),
      publishArchiveStoreToGitHub({
        token: "test-token",
        target,
        archive: baseArchive,
        commitMessage: "Save 2",
      }),
    ]);

    assert.deepEqual(usedPutShas, ["sha-initial", "sha-after-1"]);
  });

  it("preserves practiceMeta (including Sayadaw and Lineage edits) when loading archive.json from GitHub", async () => {
    const mockArchive = {
      version: 2,
      updatedAt: "2026-12-10T00:00:00.000Z",
      lineages: [{ id: "lin-1", name: "Aung Thu Kha Tradition", description: {} }],
      sayadaws: [
        {
          id: "say-1",
          lineageId: "lin-1",
          name: "Ven. Thantitharra",
          bio: {},
          books: [],
        },
      ],
      discourseMeta: {},
      practiceMeta: {
        "practice::Ang Thu Kha::Unknown::001": {
          lineage: "Aung Thu Kha Tradition",
          sayadaw: "Ven. Thantitharra",
          number: "001",
          slugTitle: "Aloke Pay Tayar",
        },
      },
      tips: [],
      events: [],
      formTabs: [],
    };
    const encoded = Buffer.from(JSON.stringify(mockArchive), "utf8").toString(
      "base64"
    );

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ sha: "sha-practice", content: encoded }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    const loaded = await fetchArchiveStoreFromGitHub({
      token: "test-token",
      target: { owner: "org", repo: "repo", branch: "main" },
    });

    assert.ok(loaded);
    assert.equal(
      loaded.practiceMeta?.["practice::Ang Thu Kha::Unknown::001"]?.sayadaw,
      "Ven. Thantitharra"
    );
    assert.equal(
      loaded.practiceMeta?.["practice::Ang Thu Kha::Unknown::001"]?.lineage,
      "Aung Thu Kha Tradition"
    );
  });

  it("surfaces a clear GitHub permission error when SHA lookup returns HTTP 403 instead of attempting a 422 write without sha", async () => {
    let putCalled = false;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PUT") {
        putCalled = true;
      }
      return new Response(
        JSON.stringify({ message: "Resource not accessible by personal access token" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    await assert.rejects(
      () =>
        commitFileToGitHub({
          token: "bad-scope-token",
          target: { owner: "org", repo: "repo", branch: "main" },
          filePath: "public/content/archive.json",
          base64Content: "e30=",
          commitMessage: "Update 1.001 to Other",
        }),
      /Resource not accessible by personal access token|Unable to read current file state from GitHub \(403\)/
    );
    assert.equal(putCalled, false);
  });
});

