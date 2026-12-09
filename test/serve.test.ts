import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { serve } from "../src/ops/serve.js";

it("serves JAR byte ranges for the Java runtime", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "wr-range-"));
  await writeFile(path.join(dir, "fixture.jar"), "abcdef");
  const server = await serve(dir);
  try {
    const url = server.url + "fixture.jar";
    for (const [range, expected, contentRange] of [
      ["bytes=1-3", "bcd", "bytes 1-3/6"],
      ["bytes=4-", "ef", "bytes 4-5/6"],
      ["bytes=-2", "ef", "bytes 4-5/6"],
    ]) {
      const response = await fetch(url, { headers: { Range: range } });
      expect(response.status).toBe(206);
      expect(response.headers.get("content-range")).toBe(contentRange);
      expect(await response.text()).toBe(expected);
    }
    const invalid = await fetch(url, { headers: { Range: "bytes=6-" } });
    expect(invalid.status).toBe(416);
    expect(invalid.headers.get("content-range")).toBe("bytes */6");
    const complete = await fetch(url);
    expect(complete.status).toBe(200);
    expect(await complete.text()).toBe("abcdef");
  } finally {
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
});
