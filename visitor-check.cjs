const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const {head} = JSON.parse(fs.readFileSync('visitor-pin.json'));
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:320,height:740}});
    const repo = 'https://github.com/Abelo9996/web-revive';
    await page.goto(repo+'/blob/'+head+'/README.md', {waitUntil:'domcontentloaded'});
    const article = page.locator('article.markdown-body');
    const target = article.getByRole('link',{name:'Play Math Slash, the Flash game shown in this recording'});
    await target.waitFor();
    const href = await target.getAttribute('href');
    assert.equal(href,'https://abelo9996.github.io/web-revive/math-slash/');
    const image = target.locator('img');
    const box = await image.boundingBox();
    assert.ok(box && box.width <= 320 && box.width > 50);
    const first = article.getByRole('link',{name:'MCP server',exact:true});
    await first.focus();
    await page.keyboard.press('Tab');
    assert.ok(await target.evaluate(a=>a===document.activeElement));
    assert.match(await article.innerText(),/After the intro, choose Play/);
    // Keep navigation in this tab so pop-up policy cannot mask a failed activation.
    const landing = page.context().waitForEvent('page',{timeout:5000}).catch(()=>null);
    await page.keyboard.press('Enter');
    const game = (await landing) || page;
    await game.waitForURL(href,{timeout:20000,waitUntil:'domcontentloaded'});
    assert.equal(await game.title(),'Math Slash');
    console.log(JSON.stringify({head,href,viewport:320,rendered_width:box.width,keyboard:'Tab, Enter',title:await game.title()}));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
