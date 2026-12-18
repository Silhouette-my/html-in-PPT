import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import { exportDeck } from './export_deck.mjs';
import { near, workspace } from './editor_test_utils.mjs';

await workspace('objects',async({page,dir,save,open,shot,object,drag,zoom,jump})=>{
  const title=object('cover-title'), art=object('cover-art');
  const key=k=>page.keyboard.press(k);
  const blank=()=>page.locator('#stage').click({position:{x:3,y:5}});
  for (const [width,height] of [[1280,720],[550,740],[1440,900]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>Math.abs(document.querySelector('#deck').getBoundingClientRect().width-document.querySelector('#canvas-wrap').clientWidth)<1);
    await page.click('#tab-insert');
    await page.click('#insert-text');
    await page.keyboard.insertText('中文简报'); await key('Enter'); await page.keyboard.insertText('一页一意');
    await blank();
    const text=page.locator('#deck .deck-text');
    assert.match(await text.innerText(),/中文简报\n一页一意/);
    assert(await text.evaluate(el=>el.scrollHeight<=el.clientHeight));
    await text.click();
    assert.equal(await page.locator('.edit-grip').count(),9);
    await shot('objects-'+width);
    await key('Delete');
    assert.equal(await text.count(),0);
  }
  await page.click('#tab-home');
  await title.dblclick();
  await title.evaluate(el=>{
    const r=new Range();r.setStart(el.firstChild,1);r.setEnd(el.firstChild,3);
    getSelection().removeAllRanges();getSelection().addRange(r);
  });
  await page.click('#bold');
  await page.locator('#text-color').evaluate(el=>{el.value='#157962';el.dispatchEvent(new Event('change',{bubbles:true}));});
  await blank();
  assert.match(await title.innerHTML(),/21, 121, 98|157962/i);
  assert.match(await title.innerHTML(),/font-weight|<b>/);
  assert.equal(await title.locator('br').count(),1);
  assert.match(await title.innerHTML(),/var\(--accent\)/);
  await title.dblclick();
  await title.evaluate(el=>{
    el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
    el.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Escape',isComposing:true}));
    el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
    const data=new DataTransfer();data.setData('text/plain','纯文本');data.setData('text/html','<img src=x onerror=alert(1)>');
    el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  });
  assert.equal(await title.textContent(),'纯文本');
  assert.equal(await title.locator('img').count(),0);
  await key('Escape'); assert.match(await title.textContent(),/把想法/);
  await art.click(); const s=await zoom(), start=await art.boundingBox();
  await drag(page.locator('[data-handle=se]'),-100,-100);
  near((await art.boundingBox()).width,start.width-100*s,1.5);
  await key('Control+z');near((await art.boundingBox()).width,start.width);
  await key('ArrowLeft'); near((await art.boundingBox()).x,start.x-s);
  assert(await page.locator('#redo').isDisabled());
  for (const kind of ['rect','ellipse','line','arrow']) {
    await page.click('#home-shape');await page.click('#shape-menu [data-shape="'+kind+'"]');
    const item=page.locator('#deck .deck-shape').last();assert.equal(await item.getAttribute('data-shape'),kind);
    await key('Meta+d');assert.equal(await page.locator('#deck .deck-shape').count(),2);
    await key('Delete');await key('Delete');
    await item.click();await key('Backspace');
    assert.equal(await page.locator('#deck .deck-shape').count(),0);
  }
  await page.click('#home-shape');await page.click('#shape-menu [data-shape="rect"]');
  const shape=page.locator('#deck .deck-shape');
  for (const dir of ['e','se','s','sw','w','nw','n','ne']) {
    const before=await shape.boundingBox();
    await drag(page.locator('[data-handle="'+dir+'"]'),22,15);
    const after=await shape.boundingBox();
    assert.ok(Math.abs(before.width-after.width)>3 || Math.abs(before.height-after.height)>3);
    await key('Control+z');
  }
  await drag(page.locator('[data-handle=rotate]'),95,30);
  assert.notEqual(await shape.evaluate(el=>parseFloat(el.style.rotate)),0);
  await key('Control+c');await key('Control+v');
  assert.equal(await shape.count(),2);
  await key('Meta+z');assert.equal(await shape.count(),1);
  await key('Control+y');assert.equal(await shape.count(),2);
  await key('Control+z');await shape.click();await key('Delete');
  const makePNG=async color=>Buffer.from(await page.evaluate(color=>{
    const canvas=document.createElement('canvas');canvas.width=300;canvas.height=150;
    const c=canvas.getContext('2d');c.fillStyle=color;c.fillRect(0,0,300,150);
    c.fillStyle='#fff';c.font='bold 38px sans-serif';c.fillText('HTML DECK',30,87);
    return canvas.toDataURL().split(',')[1];
  },color),'base64');
  const file=async (button,buffer)=>{
    const chooser=page.waitForEvent('filechooser');await page.click(button);
    await (await chooser).setFiles({name:'demo.png',mimeType:'image/png',buffer});
  };
  await file('#home-image',await makePNG('#205970'));
  const image=page.locator('#deck .deck-image');await image.waitFor();
  const old=await image.getAttribute('src');
  await drag(page.locator('[data-handle=se]'),60,0);
  const imgBox=await image.boundingBox();near(imgBox.width/imgBox.height,2,.01);
  await file('#replace-image',Buffer.from('invalid'));
  await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('无法读取'));
  assert.equal(await image.getAttribute('src'),old);
  await file('#replace-image',await makePNG('#206954'));
  await page.waitForFunction(old=>document.querySelector('#deck .deck-image').src!==old,old);
  const data=await image.getAttribute('src');assert.match(data,/^data:image\/png;base64,/);
  await drag(image,60,90);await shot('photo');
  await page.click('#format-open');
  await page.selectOption('#image-fit','cover');
  for(const [id,v] of [['crop-x',25],['crop-y',60],['image-radius',14],['image-transparency',20]]) {
    await page.fill('#'+id,String(v));await key('Tab');
  }
  assert.deepEqual(await image.evaluate(el=>[el.style.objectPosition,el.style.opacity,el.style.borderRadius]),['25% 60%','0.8','14px']);
  await page.click('#reset-image');await page.click('#inspect-close');
  assert.equal(await page.locator('#thumbnails .deck-image').getAttribute('src'),data);
  await jump(3);
  const nested=object('structure-step-1-body');
  const appearance=()=>nested.evaluate(el=>{
    const s=getComputedStyle(el); return [s.fontSize,s.lineHeight,s.color,s.fontFamily];
  });
  const original=await appearance();const pos=await nested.boundingBox();
  await nested.click();await page.click('#make-free');
  assert.deepEqual(await appearance(),original);
  near((await nested.boundingBox()).x,pos.x);near((await nested.boundingBox()).y,pos.y);
  assert.equal(await nested.getAttribute('data-step'),'1');
  await key('Control+z');
  assert.equal(await nested.evaluate(el=>el.parentElement.className),'step');
  await jump(6);const model=object('model-component');
  await model.click(); await page.click('#make-free');
  await drag(model,0,10);await page.click('#format-open');await page.click('#try-component');
  assert.equal(await page.getAttribute('#mode-view','aria-pressed'),'true');
  await page.locator('#model-k').focus();await key('ArrowRight');
  assert.equal(await page.inputValue('#model-k'),'1.1');
  await jump(7);await page.click('#spring-run');
  await page.waitForFunction(()=>Number(document.querySelector('#spring-simulation').dataset.frame)>1);
  await jump(8);await page.locator('#cube-drag').focus();await key('ArrowRight');
  assert.equal(await page.inputValue('#cube-yaw'),'-25');
  const local=await save('objects.html');await open(local);
  assert.equal(await image.getAttribute('src'),data);
  assert.equal(await page.inputValue('#model-k'),'1');
  assert.equal(await page.inputValue('#cube-yaw'),'-30');
  assert.equal(await page.locator('#deck [data-running=true]').count(),0);
  assert.equal(await page.locator('#thumbnails .deck-image').count(),1);
  await page.click('#tab-show');const popup=page.waitForEvent('popup');await page.click('#presenter');const audience=await popup;
  assert.equal(await audience.locator('.deck-image').getAttribute('src'),data);
  await page.click('#controller-end');
  const output=path.join(dir,'photo-export');
  await exportDeck({'--html':local,'--output-dir':output,'--pages':'1,6'});
  const png=await fs.readFile(path.join(output,'slides/slide-01.png'));
  const pixel=await page.evaluate(async base64=>{
    const img=new Image();img.src='data:image/png;base64,'+base64;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=900;
    const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
    const photo=document.querySelector('#deck .deck-image');
    return [...ctx.getImageData(photo.offsetLeft+10,photo.offsetTop+10,1,1).data];
  },png.toString('base64'));
  assert.deepEqual(pixel,[32,105,84,255]);
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('#deck > .slide:visible').count(),10);
  assert.equal(await page.locator('.speaker-note:visible,#edit-layer:visible').count(),0);
});
console.log('PASS: three layouts, IME, styled selection, safe paste, images, shapes, resize, ratio, rotation, clipboard, effects, print.');
