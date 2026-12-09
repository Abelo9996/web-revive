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
    const deadline = Date.now() + 120_000;
    while (true) {
      const png = await page.locator("#wr-stage").screenshot();
      const { data } = decodePng(png);
      let green = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 26 && data[i + 1] === 147 && data[i + 2] === 111) green++;
      }
      if (green >= 1000) {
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
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
