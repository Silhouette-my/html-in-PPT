import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import { exportDeck } from './export_deck.mjs';
import { workspace } from './editor_test_utils.mjs';

await workspace('pages', async ({page,dir,open,save,jump})=>{
  const slides=()=>page.locator('#deck > .slide');
  const count=()=>slides().count();
  const slideId=i=>slides().nth(i).getAttribute('data-slide-id');
  const action=async id=>{
    await page.click('#page-options');
    await page.click('#'+id);
  };
  const pageNumbers=async()=>{
    const values=await page.locator('#deck > .slide').evaluateAll(nodes=>
      nodes.map(slide=>slide.querySelector('[data-page-number]')?.textContent.trim()||''));
    assert.equal(values.length,await count());
    assert.deepEqual(values,values.map((_,i)=>String(i+1).padStart(2,'0')+' / '+String(values.length).padStart(2,'0')));
  };
  const slider=id=>page.locator('#deck > .slide.active [data-control="'+id+'"]');
  const setMode=async mode=>{
    await page.click('#edit-menu-button');
    await page.click('#mode-'+mode);
  };
  const setRange=async(locator,value)=>locator.evaluate((el,v)=>{
    el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));
  },value);

  assert.equal(await count(),10);
  await pageNumbers();
  await jump(6);
  const baseOrder=await Promise.all(Array.from({length:10},(_,i)=>slideId(i)));
  assert.equal(await page.locator('#deck > .slide.active').getAttribute('data-slide-id'),'model');
  await action('duplicate-slide');
  assert.equal(await count(),11);
  assert.equal(await page.evaluate(()=>htmlDeck.getState().index),6);
  const modelCopy=await slideId(6);
  assert.notEqual(modelCopy,'model');
  assert.deepEqual(await page.locator('#deck > .slide').evaluateAll(nodes=>nodes.map(n=>n.dataset.slideId)),
    [...baseOrder.slice(0,6),modelCopy,...baseOrder.slice(6)]);
  await pageNumbers();
  assert.equal(await page.locator('#thumbnails .thumb').count(),11);
  assert.equal(await page.locator('#overview-grid .overview-item').count(),11);
  assert.equal(await page.evaluate(()=>location.hash),'#slide-7');

  const sourceK=page.locator('#deck > .slide[data-slide-id="model"] #model-k');
  const copyK=slider('model-k');
  await setMode('view');
  assert.notEqual(await sourceK.getAttribute('id'),await copyK.getAttribute('id'));
  assert.equal(await page.locator('#deck > .slide[data-slide-id="model"] label[for="'+await sourceK.getAttribute('id')+'"]').count(),1);
  assert.equal(await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] label[for="'+await copyK.getAttribute('id')+'"]').count(),1);
  await setRange(copyK,3.2);
  assert.equal(await copyK.inputValue(),'3.2');
  assert.equal(await sourceK.inputValue(),'1');
  assert.notEqual(await page.locator('#deck > .slide[data-slide-id="model"] #model-line').getAttribute('points'),
    await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] [data-control="model-line"]').getAttribute('points'));
  assert.notEqual(await page.locator('#deck > .slide[data-slide-id="model"] #model-k-value').textContent(),
    await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] [data-control="model-k-value"]').textContent());

  await action('move-up');
  assert.equal(await slideId(5),modelCopy);
  assert.equal(await page.evaluate(()=>location.hash),'#slide-6');
  await pageNumbers();
  await action('move-down');
  assert.equal(await slideId(6),modelCopy);
  assert.equal(await page.evaluate(()=>location.hash),'#slide-7');
  await pageNumbers();
  await page.click('#undo');
  assert.equal(await slideId(5),modelCopy);
  await page.click('#redo');
  assert.equal(await slideId(6),modelCopy);
  assert.equal(await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] [data-control="model-k"]').inputValue(),'3.2');
  assert.equal(await page.locator('#deck > .slide[data-slide-id="model"] #model-k').inputValue(),'1');
  await pageNumbers();

  await jump(8);
  await setMode('edit');
  assert.equal(await page.locator('#deck > .slide.active').getAttribute('data-effect'),'physics');
  await action('duplicate-slide');
  assert.equal(await count(),12);
  const springCopy=await slideId(8);
  assert.notEqual(springCopy,'spring');
  const sourceDamping=page.locator('#deck > .slide[data-slide-id="spring"] #spring-damping');
  const copyDamping=slider('spring-damping');
  assert.notEqual(await sourceDamping.getAttribute('id'),await copyDamping.getAttribute('id'));
  await setRange(copyDamping,2.3);
  assert.equal(await sourceDamping.inputValue(),'0.8');
  assert.equal(await copyDamping.inputValue(),'2.3');
  await setMode('view');
  const sourceSimulation=page.locator('#deck > .slide[data-slide-id="spring"] #spring-simulation');
  const copySimulation=page.locator('#deck > .slide[data-slide-id="'+springCopy+'"] [data-control="spring-simulation"]');
  await page.locator('#deck > .slide.active [data-control="spring-run"]').click();
  await page.waitForFunction(id=>Number(document.querySelector('#deck > .slide[data-slide-id="'+id+'"] [data-control="spring-simulation"]').dataset.frame)>2,springCopy);
  assert.equal(await copySimulation.getAttribute('data-running'),'true');
  assert.equal(await sourceSimulation.getAttribute('data-running'),'false');
  await jump(2);
  assert.equal(await copySimulation.getAttribute('data-running'),'false');
  await setMode('edit');

  await page.click('#tab-home');
  await page.click('#new-slide');
  assert.equal(await count(),13);
  const blankId=await slides().nth(2).getAttribute('data-slide-id');
  assert(blankId);
  assert.equal(await page.evaluate(()=>htmlDeck.getState().index),2);
  await pageNumbers();
  await action('delete-slide');
  assert.equal(await count(),12);
  await page.click('#undo');
  assert.equal(await count(),13);
  assert.equal(await slideId(2),blankId);
  await pageNumbers();
  await jump(3); await action('delete-slide');
  assert.equal(await count(),12);
  const springCopyPage=await page.locator('#deck > .slide').evaluateAll(
    (nodes,id)=>nodes.findIndex(n=>n.dataset.slideId===id)+1,springCopy);
  await jump(springCopyPage); await action('delete-slide');
  assert.equal(await count(),11);
  assert.equal(await slideId(6),modelCopy);

  await jump(7);
  await page.click('#notes-expand');
  const note=page.locator('#note-text');
  await note.waitFor({state:'visible'});
  const noteInput='编辑页备注第一段\n第二段解释\n• 独立要点\n1. 检查副本\n2. 确认映射\n[操作提示]调节第七页曲线';
  await note.fill(noteInput);
  await page.locator('#stage').click({position:{x:5,y:5}});
  await page.waitForFunction(id=>document.querySelector('#deck > .slide[data-slide-id="'+id+'"] .speaker-note')?.textContent.includes('独立要点'),modelCopy);
  const cleanNotes=page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] .speaker-note');
  assert.equal(await cleanNotes.locator('p:not([data-cue])').count(),2);
  assert.equal(await cleanNotes.locator('ul li').count(),1);
  assert.equal(await cleanNotes.locator('ol li').count(),2);
  assert.equal(await cleanNotes.locator('p[data-cue]').count(),1);
  await pageNumbers();
  const copiedNote=await cleanNotes.innerText();
  assert.match(copiedNote,/编辑页备注第一段/);
  assert.match(copiedNote,/调节第七页曲线/);
  assert.deepEqual(await page.evaluate(()=>htmlDeck.getSlides()[6].noteBlocks.slice(-1)[0]),
    {type:'cue',label:'操作提示',text:'调节第七页曲线'});

  const saved=await save('pages-and-notes.html');
  await open(saved);
  assert.equal(await count(),11);
  assert.equal(await page.locator('#thumbnails .thumb').count(),11);
  assert.equal(await page.locator('#overview-grid .overview-item').count(),11);
  assert.deepEqual(await page.locator('#deck > .slide').evaluateAll(nodes=>nodes.map(n=>n.dataset.slideId)),
    [...baseOrder.slice(0,6),modelCopy,...baseOrder.slice(6)]);
  await pageNumbers();
  assert.equal(await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] .speaker-note p:not([data-cue])').count(),2);
  assert.equal(await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] .speaker-note ul li').count(),1);
  assert.equal(await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] .speaker-note ol li').count(),2);
  assert.equal(await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] .speaker-note p[data-cue]').count(),1);
  assert.equal(await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"] [data-control="model-k"]').inputValue(),'1');
  assert.equal(await page.locator('#deck > .slide[data-slide-id="model"] #model-k').inputValue(),'1');
  assert.equal(await page.locator('#deck [data-running="true"]').count(),0);

  const popup=page.waitForEvent('popup');
  await page.click('#tab-show');await page.click('#presenter');
  const audience=await popup;
  assert.equal(await audience.locator('#audience-slide [data-slide-id]').getAttribute('data-slide-id'),'cover');
  await page.locator('#controller-jump').fill('7');
  await page.click('#controller-go');
  assert.equal(await audience.locator('#audience-slide [data-slide-id]').getAttribute('data-slide-id'),modelCopy);
  assert.equal(await audience.locator('#audience-slide .speaker-note').count(),0);
  assert.equal(await audience.locator('#audience-slide [data-control="model-k"]').inputValue(),'1');
  assert.match(await page.textContent('#controller-notes'),/编辑页备注第一段/);
  await page.click('#controller-end');

  // A cloned 3D view must forward audience pointer and keyboard actions to its
  // own controls, including after Save As and a physical thumbnail drag.
  await page.click('#tab-home');
  await jump(9);
  await action('duplicate-slide');
  const cubeId=await slideId(9);
  await page.locator('#thumbnails .thumb').nth(9).dragTo(page.locator('#thumbnails .thumb').nth(8),{targetPosition:{x:10,y:5}});
  assert.equal(await slideId(8),cubeId);
  await page.click('#tab-show');
  const opened=page.waitForEvent('popup');await page.click('#presenter');const view=await opened;
  await view.locator('[data-control="cube-drag"]').focus();await view.keyboard.press('ArrowRight');
  assert.equal(await slider('cube-yaw').inputValue(),'-25');
  assert.equal(await page.inputValue('#cube-yaw'),'-30');
  await page.click('#controller-end');
  await open(saved);

  const output=path.join(dir,'pptx');
  await exportDeck({'--html':saved,'--output-dir':output,'--pages':'6-7'});
  const manifest=JSON.parse(await fs.readFile(path.join(output,'manifest.json'),'utf8'));
  assert.equal(manifest.mapping.length,2);
  assert.deepEqual(manifest.mapping.map(x=>x.sourcePage),[6,7]);
  assert.equal(manifest.titles[1],await page.locator('#deck > .slide[data-slide-id="'+modelCopy+'"]').getAttribute('data-title'));
  assert.match(manifest.notes[1],/编辑页备注第一段/);
  const pptx=await JSZip.loadAsync(await fs.readFile(path.join(output,manifest.pptx)));
  const noteXml=await pptx.file('ppt/notesSlides/notesSlide2.xml').async('string');
  for (const value of ['编辑页备注第一段','第二段解释','独立要点','检查副本','确认映射','操作提示','调节第七页曲线']) {
    assert(noteXml.includes(value),'PPTX native notes must preserve '+value);
  }
  const slideXml=await pptx.file('ppt/slides/slide2.xml').async('string');
  assert.equal((slideXml.match(/<p:pic\b/g)||[]).length,1);
  assert(!slideXml.includes('编辑页备注第一段'));
});
console.log('PASS: duplicate, independent effects, reorder, insert/delete/undo, notes, offline reopen, presenter and PPTX mapping.');
