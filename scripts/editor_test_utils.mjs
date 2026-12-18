import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { launchBrowser } from './browser.mjs';

export const template = fileURLToPath(new URL('../assets/deck-template.html', import.meta.url));
export async function workspace(name, test) {
  const keep = process.env.HTML_DECK_TEST_ARTIFACTS;
  if (keep) await fs.mkdir(keep, {recursive:true});
  const dir = await fs.mkdtemp(path.join(keep || os.tmpdir(), 'deck-'+name+'-'));
  const browser = await launchBrowser(chromium);
  const context = await browser.newContext({offline:true,acceptDownloads:true,
    viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errors = [];
  context.on('page',p=>p.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack);}));
  context.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url());});
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  async function open(file=template) {
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(async()=>{await htmlDeck.ready;await document.fonts.ready;});
    assert.deepEqual(errors,[]);
  }
  async function save(name, trigger=()=>page.click('#save-copy')) {
    const download = page.waitForEvent('download');
    await trigger();
    const file=await download, dest=path.join(dir,name || file.suggestedFilename());
    await file.saveAs(dest);
    return dest;
  }
  const shot = async label => {
    if (keep) await page.screenshot({path:path.join(dir,label+'.png')});
  };
  const jump = async n => {
    await page.locator('#thumbnails .thumb').nth(n-1).click();
    assert.equal(await page.evaluate(()=>htmlDeck.getState().index),n-1);
  };
  const object = id => page.locator('#deck .slide.active [data-object-id="'+id+'"]');
  const zoom = () => page.locator('#deck').evaluate(el=>el.getBoundingClientRect().width/1600);
  const drag = async (locator,dx,dy,cancel=false) => {
    const b=await locator.boundingBox(), s=await zoom();
    const x=b.x+b.width/2, y=b.y+b.height/2;
    await page.mouse.move(x,y); await page.mouse.down();
    await page.mouse.move(x+dx*s,y+dy*s,{steps:6});
    if (cancel) await page.keyboard.press('Escape');
    await page.mouse.up();
  };
  try {
    if (keep) console.log('Artifacts:',dir);
    await open();
    await test({page,dir,open,save,shot,object,jump,drag,zoom,context});
    assert.deepEqual(errors,[]);
  } catch (err) {
    if (keep && !page.isClosed()) await shot('failure');
    throw err;
  } finally {
    await browser.close();
    if (!keep) await fs.rm(dir,{recursive:true,force:true});
  }
}
export function near(n,value,tolerance=1) {
  assert.ok(Math.abs(n-value)<=tolerance, n+' is not within '+tolerance+' of '+value);
}
