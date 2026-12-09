import { writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { decodePng, serve } from "../../dist/index.js";

const [site, screenshot] = process.argv.slice(2);
if (!site || !screenshot) throw new Error("Usage: node check.mjs SITE SCREENSHOT");
const server = await serve(path.resolve(site));
try {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on("console", message => console.log(message.type(), message.text()));
    page.on("response", response => {
      if (response.status() >= 400 || response.url().endsWith(".jar")) console.log(response.status(), response.url());
    });
    page.on("pageerror", error => console.error(error.message));
    page.on("requestfailed", request => console.error(request.url(), request.failure()?.errorText));
    await page.goto(server.url, { waitUntil: "domcontentloaded" });
    if (process.argv[4] === "--expect-java-failure") {
      const consolePanel = page.locator("#wr-java-console");
      await consolePanel.locator("summary").click({timeout: 90000});
      await page.waitForFunction(() => document.querySelector("#wr-java-log")?.textContent.includes("ClassNotFoundException: Marker"),
        undefined, {timeout: 90000});
      await page.screenshot({path: screenshot});
      console.log("The packaged page displayed the missing Marker exception.");
    } else {
      const deadline = Date.now() + 120_000;
      while (true) {
        const png = await page.locator("#wr-stage").screenshot();
        const { data, width } = decodePng(png);
        // AWT paints the green background before its caption. Wait for both.
        let left = width, right = -1, top = Infinity, bottom = -1;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] !== 26 || data[i + 1] !== 147 || data[i + 2] !== 111) continue;
          const x = (i / 4) % width;
          const y = Math.floor(i / 4 / width);
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
        let captionPixels = 0;
        for (let y = top + 2; y < bottom - 1; y++) {
          for (let x = left + 2; x < right - 1; x++) {
            const i = (y * width + x) * 4;
            if (data[i] > 225 && data[i + 1] > 225 && data[i + 2] > 225) captionPixels++;
          }
        }
        if (right - left >= 200 && bottom - top >= 60 && captionPixels >= 20) {
          await writeFile(screenshot, png);
          console.log("The support JAR painted its marker in Chromium.");
          break;
        }
        if (Date.now() >= deadline) {
          await writeFile(screenshot, png);
          throw new Error("Timed out waiting for the support JAR marker");
        }
        await delay(1500);
      }
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
