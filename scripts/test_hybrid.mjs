import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import { exportDeck, parseExportOptions } from './export_deck.mjs';
import { exportPptx } from './export_pptx.mjs';
import { makeHybridExample } from './hybrid_example.mjs';
import { workspace } from './editor_test_utils.mjs';

assert.equal(parseExportOptions(['--html','x','--mode','hybrid','--steps'])['--mode'],'hybrid');
assert.throws(()=>parseExportOptions(['--html','x','--mode','hybrid','--mode','screenshot']),/duplicate/);
await assert.rejects(exportDeck({'--mode':'guess'}),/screenshot or hybrid/);
await assert.rejects(exportPptx({'--mode':'hybrid'}),/not PNG/);

await workspace('hybrid',async({dir,page,open,shot,jump})=>{
  const file=path.join(dir,'示例 #1.html');
  await makeHybridExample(file);
  await assert.rejects(makeHybridExample(file),{code:'EEXIST'});
  await open(file);
  assert.equal(await page.title(),'一份文稿，两种用法 · html-in-PPT');
  assert.equal(await page.textContent('#filename-button'),'一份文稿，两种用法.pptx');
  assert.equal(await page.inputValue('#rename-input'),'一份文稿，两种用法.pptx');
  await jump(2);await shot('chart-table');
  const run=async(tag,extra={})=>{
    const result=await exportDeck({'--html':file,'--auto-version':path.join(dir,tag),...extra});
    assert.equal(result.timings.browserLaunches,1);
    const read=name=>fs.readFile(path.join(result.outputDirectory,name));
    const manifest=JSON.parse(await read('manifest.json'));
    const zip=await JSZip.loadAsync(await read(result.output));
    const bundle=await JSZip.loadAsync(await fs.readFile(result.bundle));
    assert.deepEqual(Object.keys(bundle.files).sort(),[manifest.pptx,manifest.html,'使用说明.txt'].sort());
    const xml=i=>zip.file('ppt/slides/slide'+i+'.xml').async('string');
    const notes=i=>zip.file('ppt/notesSlides/notesSlide'+i+'.xml').async('string');
    return {result,read,zip,manifest,xml,notes,bundle};
  };
  const fixed=await run('fixed');
  const mixed=await run('editable',{'--mode':'hybrid'});
  assert.equal(fixed.result.slides,4);assert.equal(mixed.result.slides,4);
  assert.deepEqual(fixed.manifest.notes,mixed.manifest.notes);
  for(let i=1;i<=4;i++) {
    const name='slides/'+fixed.manifest.slides[i-1];
    assert((await fixed.read(name)).equals(await mixed.read(name)),'both modes share the same reference pixels on page '+i);
    assert.equal((await fixed.xml(i)).match(/<p:pic\b/g).length,1);
    assert.equal(await fixed.notes(i),await mixed.notes(i));
  }
  const scenes=mixed.manifest.hybrid;
  assert.equal(scenes[0].linkId,'cover-title');
  assert.equal(scenes[0].objects.find(o=>o.id==='cover-title').type,'text');
  const cover=await mixed.xml(1);
  assert.match(cover,/一份文稿，/);assert.match(cover,/两种用法/);assert.match(cover,/BF432C/i);
  assert.match(cover,/a:hlinkClick r:id="rIdHtmlDeck"/);
  assert.doesNotMatch(cover,/操作提示/);
  const links=await mixed.zip.file('ppt/slides/_rels/slide1.xml.rels').async('string');
  assert(links.includes(encodeURIComponent(path.basename(file))));
  assert.match(await mixed.bundle.file('使用说明.txt').async('string'),/混合 PPTX/);
  assert.match(await mixed.xml(2),/<a:tbl>/);
  assert.match(await mixed.xml(2),/示意评分 \/ 分 · 范围 0–100/);
  assert.match(await mixed.xml(2),/<a:ea typeface="Microsoft YaHei"/);
  assert.doesNotMatch(await mixed.xml(2),/typeface="PingFang SC"/);
  assert.match(await mixed.xml(2),/<c:chart\b/);
  const chartName=Object.keys(mixed.zip.files).find(n=>/^ppt\/charts\/chart\d+\.xml$/.test(n));
  assert(chartName);const chart=await mixed.zip.file(chartName).async('string');
  assert.match(chart,/<c:barChart>/);
  for (const value of ['42','65','78','方案 A','方案 B','方案 C']) assert(chart.includes(value));
  assert(Object.keys(mixed.zip.files).some(n=>/^ppt\/embeddings\/.*\.xlsx$/.test(n)));
  assert.deepEqual(scenes[2].objects.filter(o=>['rect','ellipse','image','line','arrow'].includes(o.type)).map(o=>o.type),
    ['rect','image','ellipse','arrow','line']);
  assert.match(await mixed.xml(3),/rot="10800000"/);
  assert.match(await mixed.xml(3),/alpha val="74000"/);
  assert(scenes[3].fallbacks.some(f=>f.id==='spring-component' && f.scope==='object'));
  // Check actual embedded pixels behind the native title, not only the manifest.
  const media=links.match(/Type="[^"]*\/image" Target="([^"]+)"/)[1];
  const data=await mixed.zip.file(path.posix.normalize('ppt/slides/'+media)).async('base64');
  const ink=await page.evaluate(async url=>{
    const img=new Image();img.src=url;await img.decode();
    const c=document.createElement('canvas');c.width=1600;c.height=900;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
    const region=ctx.getImageData(85,148,820,231).data;
    let dark=0;for(let i=0;i<region.length;i+=4)if(region[i]<200||region[i+1]<200||region[i+2]<200)dark++;
    return dark;
  },'data:image/png;base64,'+data);
  assert.equal(ink,0,'moving the native title must not reveal a baked-in copy');
  const local=await run('wps',{'--mode':'hybrid','--pages':'1','--url':'http://127.0.0.1:39482/'});
  const guide=await local.bundle.file('使用说明.txt').async('string');
  assert.match(guide,/首页文字“一份文稿， 两种用法。”链接到：http:\/\/127\.0\.0\.1:39482\//);
  assert.match(guide,/npm run present -- --html .* --port 39482 --no-open/);
  assert.match(await local.zip.file('ppt/slides/_rels/slide1.xml.rels').async('string'),/Target="http:\/\/127\.0\.0\.1:39482\/"/);
  assert.doesNotMatch(await fixed.bundle.file('使用说明.txt').async('string'),/--port/);
  const steps=await run('steps',{'--mode':'hybrid','--pages':'2-3','--steps':true,'--url':'https://example.org/view?x=1&y=2'});
  assert.doesNotMatch(await steps.bundle.file('使用说明.txt').async('string'),/--port/);
  assert.deepEqual(steps.manifest.mapping.map(m=>[m.sourcePage,m.step]),[[2,0],[2,1],[3,0]]);
  assert.doesNotMatch(await steps.xml(1),/<c:chart\b|人为构造/);
  assert.match(await steps.xml(2),/<c:chart\b/);
  assert.match(await steps.notes(1),/源页 2 · 初始/);
  assert.match(await steps.notes(2),/源页 2 · 步骤 1/);
  assert.match(await steps.notes(3),/源页 3/);
  // Cover-fit cropping and a shadowed overlap exercise two separate paths:
  // actual native picture cropping and isolation of just the complex layer.
  const decorated=path.join(dir,'cropped.html');
  await fs.writeFile(decorated,(await fs.readFile(file,'utf8'))
    .replace('left:88px;top:232px;width:844px;height:528px','left:88px;top:232px;width:700px;height:528px;object-fit:cover;object-position:25% 50%;opacity:0.8')
    .replace('background:#2d3934;opacity:.82','background:#2d3934;opacity:.82;box-shadow:5px 9px 18px #2228')
    .replace('left:1084px;top:416px','rotate:-8deg;left:1084px;top:416px'));
  const cropped=await run('crop',{'--mode':'hybrid','--pages':'3','--html':decorated});
  const cropXml=await cropped.xml(1);
  assert.match(cropXml,/<a:srcRect l="[1-9]\d*" t="0" r="[1-9]\d*" b="0"/);
  assert.match(cropXml,/<a:alphaModFix amt="80000"/);
  assert.match(cropXml,/rot="21120000"/);
  assert.equal(cropped.manifest.hybrid[0].objects.find(o=>o.id==='picture-rect').type,'raster');
  assert.equal(cropped.manifest.hybrid[0].objects.find(o=>o.id==='photo').type,'image');
  const overlay=path.join(dir,'overlay.html');
  await fs.writeFile(overlay,(await fs.readFile(file,'utf8'))
    .replace('<div class="cover-art"', '<div style="position:absolute;z-index:5;left:120px;top:190px;width:100px;height:60px;background:#333">前景图层</div><div class="cover-art"'));
  const flat=await run('overlap',{'--mode':'hybrid','--pages':'1','--html':overlay});
  assert.match(flat.manifest.hybrid[0].fallbacks[0].reason,/前景遮挡/);
  const unmarked=path.join(dir,'unmarked.html');
  await fs.writeFile(unmarked,(await fs.readFile(file,'utf8')).replace(/ data-object-id="[^"]+"/g,''));
  const legacy=await run('fallback',{'--mode':'hybrid','--pages':'1','--html':unmarked});
  assert.equal(legacy.manifest.hybrid[0].fallbacks[0].scope,'page');
  assert.equal(legacy.manifest.hybrid[0].objects.length,1);
  assert.equal((await legacy.xml(1)).match(/<p:pic\b/g).length,1);
});
console.log('PASS: hybrid live HTML capture, real native objects and chart workbook, title-free background, stacking, notes, link, ZIP, steps and page fallback.');
