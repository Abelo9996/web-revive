import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, writeFile, mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { packageSite, resolveLicense } from "../src/ops/package.js";
import { buildSwf, buildZip, fakeClass } from "./fixtures.js";

describe("packageSite", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "wr-pkg-"));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("puts support JARs on an explicit main class's class path", async () => {
    const gameFile = path.join(dir, "application.jar");
    const dependency = path.join(dir, "support lib.JAR");
    const data = path.join(dir, "theme.txt");
    await writeFile(gameFile, buildZip([{ name: "Demo.class", data: fakeClass(52) }]));
    await writeFile(dependency, buildZip([{ name: "Helper.class", data: fakeClass(52) }]));
    await writeFile(data, "fixture");

    const site = await packageSite(path.join(dir, "work"), {
      kind: "java", gameFile, mainClass: "Demo", assets: [dependency, data],
    });
    const html = await readFile(site.indexHtml, "utf8");
    expect(html).toContain('cheerpjRunMain("Demo", "/app/application.jar:/app/support lib.JAR")');
  });

  it("preserves the working site when a support JAR has the game's filename", async () => {
    const gameFile = path.join(dir, "app.jar");
    await mkdir(path.join(dir, "lib"));
    const dependency = path.join(dir, "lib", "app.jar");
    const original = buildZip([{ name: "Start.class", data: fakeClass(52) }]);
    await writeFile(gameFile, original);
    await writeFile(dependency, buildZip([{ name: "Helper.class", data: fakeClass(52) }]));
    const work = path.join(dir, "work");
    const options = { kind: "java" as const, gameFile, mainClass: "Start" };
    const site = await packageSite(work, options);
    await expect(packageSite(work, { ...options, assets: [dependency] })).rejects.toThrow(/rename one/);
    expect(await readFile(path.join(site.siteDir, "app.jar"))).toEqual(original);
  });

  it("keeps a working site intact when a requested support JAR is missing", async () => {
    const gameFile = path.join(dir, "application.jar");
    const support = path.join(dir, "support.jar");
    const work = path.join(dir, "work");
    const original = buildZip([{ name: "Demo.class", data: fakeClass(52) }]);
    await writeFile(gameFile, original);
    await writeFile(support, buildZip([{ name: "Helper.class", data: fakeClass(52) }]));
    const options = { kind: "java" as const, gameFile, mainClass: "Demo", assets: [support] };
    const first = await packageSite(work, options);
    const html = await readFile(first.indexHtml, "utf8");

    await writeFile(gameFile, buildZip([{ name: "Changed.class", data: fakeClass(52) }]));
    const missing = path.join(dir, "missing.jar");
    await expect(packageSite(work, { ...options, assets: [support, missing] }))
      .rejects.toThrow(`asset file not found: ${missing}`);
    expect(await readFile(first.indexHtml, "utf8")).toBe(html);
    expect(await readFile(path.join(first.siteDir, "application.jar"))).toEqual(original);
  });

  it("builds a Flash site that references the bundled Ruffle and the game", async () => {
    const ruffleDir = path.join(dir, "ruffle-cache");
    await mkdir(ruffleDir, { recursive: true });
    await writeFile(path.join(ruffleDir, "ruffle.js"), "// ruffle");
    const gameFile = path.join(dir, "game.swf");
    await writeFile(gameFile, buildSwf({ stagePx: { width: 320, height: 240 } }));

    const ws = path.join(dir, "work");
    const r = await packageSite(ws, {
      gameFile,
      kind: "flash",
      title: "My Game",
      width: 320,
      height: 240,
      sourceUrl: "https://old.example.com/play.html",
      captureTimestamp: "20080101000000",
      rufflePath: ruffleDir,
    });
    expect(r.runtime).toBe("ruffle");
    expect(r.stage).toEqual({ width: 320, height: 240 });
    expect(r.files).toContain("ruffle");
    expect(r.files).toContain("game.swf");

    const html = await readFile(r.indexHtml, "utf8");
    expect(html).toContain('"game.swf"');
    expect(html).toContain("ruffle/ruffle.js");
    expect(html).toContain("320px");
    expect(html).toContain("old.example.com/play.html");
  });

  it("builds a Java site that references the CheerpJ loader and an applet tag", async () => {
    const gameFile = path.join(dir, "applet.jar");
    await writeFile(gameFile, buildZip([{ name: "A.class", data: fakeClass(52) }]));
    const library = path.join(dir, "support,one.JAR");
    const data = path.join(dir, "settings.txt");
    await writeFile(library, buildZip([{ name: "Support.class", data: fakeClass(52) }]));
    await writeFile(data, "fixture");
    const ws = path.join(dir, "work-java");
    const r = await packageSite(ws, {
      gameFile,
      kind: "java",
      appletClass: "com.example.A",
      assets: [library, data, library],
      cheerpjLoaderUrl: "https://cjrtnc.leaningtech.com/4.3/loader.js",
      cheerpjVersion: "4.3",
    });
    expect(r.runtime).toBe("cheerpj");
    const html = await readFile(r.indexHtml, "utf8");
    expect(html).toContain("cjrtnc.leaningtech.com/4.3/loader.js");
    expect(html).toContain('code="com.example.A"');
    expect(html).toContain('archive="applet.jar,support%2Cone.JAR"');
    expect(html).toContain("cheerpjInit()");
  });

  it("refuses to package Flash without a Ruffle build", async () => {
    const gameFile = path.join(dir, "g.swf");
    await writeFile(gameFile, buildSwf());
    await expect(packageSite(path.join(dir, "w2"), { gameFile, kind: "flash" })).rejects.toThrow(/Ruffle/);
  });
  it("looks up a relative license next to the game before the current directory", async () => {
    const gameDir = path.join(dir, "game");
    await mkdir(gameDir, { recursive: true });
    const gameFile = path.join(gameDir, "game.swf");
    await writeFile(gameFile, "x");
    await writeFile(path.join(gameDir, "LICENSE"), "GPL");
    // The test runs from the repo root, which has its own LICENSE; it must not be picked.
    expect(resolveLicense("LICENSE", gameFile)).toBe(path.join(gameDir, "LICENSE"));
  });

  it("fails instead of silently dropping a missing license", async () => {
    const gameFile = path.join(dir, "game.swf");
    await writeFile(gameFile, "x");
    expect(() => resolveLicense("NO-SUCH-LICENSE.md", gameFile)).toThrow(/license file not found/);
  });
});
