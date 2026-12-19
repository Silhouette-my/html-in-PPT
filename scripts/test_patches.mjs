import assert from 'node:assert/strict';
import { workspace,near } from './editor_test_utils.mjs';
import { exportDeck } from './export_deck.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
import { template } from './editor_test_utils.mjs';

await workspace('agent',async({page,dir,open,save,object,jump,shot})=>{
  const click=id=>page.click('#'+id);
  const current=()=>page.evaluate(()=>htmlDeck.editor.revision);
  const patch=async(...operations)=>({version:1,revision:await current(),operations});
  const apply=p=>page.evaluate(input=>htmlDeck.editor.apply(input),p);
  const preview=p=>page.evaluate(input=>htmlDeck.editor.preview(input),p);
  const reject=async(p,reason)=>{
    const snapshot=()=>page.evaluate(()=>[document.querySelector('#deck').innerHTML,htmlDeck.editor.revision]);
    const before=await snapshot();
    await assert.rejects(apply(p),reason);assert.deepEqual(await snapshot(),before);
  };
  const ctx=()=>page.evaluate(()=>htmlDeck.editor.getContext());
  const first=object('cover-title'),art=object('cover-art');
  const move={action:'move',id:'cover-art',dx:-32,dy:10};
  const text={action:'text',id:'cover-title',find:'想法',text:'推理'};
  const style={action:'style',id:'idea-title',color:'#326354',fontSize:58};
  await first.click();await art.click({modifiers:['Shift']});
  const context=await ctx();assert.equal(context.version,1);
  assert.deepEqual(context.objects.map(n=>n.id),['cover-title','cover-art']);
  assert.equal(context.objects[0].text,'把想法\n讲清楚。');
  assert.doesNotMatch(JSON.stringify(context),/讲稿|开场提示|data:image|实验结论|model-k|源文稿/);
  const good=await patch(text,move,style);
  assert.deepEqual((await preview(good)).changes.map(n=>n.page),[1,1,2]);
  assert.equal(await first.textContent(),'把想法讲清楚。');
  for (const [bad,message] of [
    [{...move,id:'not-found'},/找不到对象/],
    [{...move,id:'cover-title'},/重复/],
    [{...style,onclick:'alert(1)'},/不支持字段/],
    [{...style,innerHTML:'<script>'},/不支持字段/],
    [{...style,color:'url(https://invalid)'},/RRGGBB/],
    [{...style,fontFamily:'x; background:url(bad)'},/字体/],
    [{...style,fontSize:401},/字号/],
    [{...move,dx:9000},/dx/],
    [{...move,dy:null},/dy/],
    [{...move,id:'idea-title'},/自由布局/],
    [{action:'delete',id:'idea-title'},/不支持/],
    [{action:'component',id:'model-component',params:{k:2.05}},/步长/],
    [{action:'component',id:'model-component',params:{mid:20}},/mid/],
    [{action:'chart',id:'evidence-chart',axisMax:0},/轴上限/]
  ]) await reject(await patch(text,bad),message);
  await reject({...good,version:2},/version/);
  await reject({...good,revision:'stale'},/过期/);
  await page.evaluate(()=>{document.querySelector('#deck .cover-meta').dataset.objectId='cover-title';});
  await reject(good,/重复的对象/);
  await page.evaluate(()=>{document.querySelector('#deck .cover-meta').dataset.objectId='cover-meta';});
  await click('agent-open');
  const copied=JSON.parse(await page.inputValue('#agent-context'));
  assert.deepEqual(copied,context);
  await page.fill('#agent-input',JSON.stringify(good,null,2));await click('agent-preview');
  assert.match(await page.textContent('#agent-summary'),/第 2 页/);
  assert.equal(await first.textContent(),'把想法讲清楚。');
  await shot('preview');
  await page.fill('#agent-input','{}');assert(await page.locator('#agent-apply').isDisabled());
  await click('agent-preview');assert.match(await page.textContent('#agent-summary'),/不能为空/);
  await page.fill('#agent-input',JSON.stringify(good));await click('agent-preview');await click('agent-apply');
  assert.equal(await first.textContent(),'把推理讲清楚。');assert.equal(await first.locator('br').count(),1);
  assert.match(await first.innerHTML(),/var\(--accent\)/);near(await art.evaluate(n=>n.offsetLeft),994);
  await reject(good,/过期/);await click('undo');
  assert.equal(await first.textContent(),'把想法讲清楚。');near(await art.evaluate(n=>n.offsetLeft),1026);
  assert.equal(await page.locator('#deck [data-object-id=idea-title]').evaluate(n=>n.style.color),'');
  await reject(good,/过期/);
  await page.locator('#stage').click({position:{x:4,y:3}});
  await art.click({button:'right'});await click('ctx-lock');
  await reject(await patch(text,move),/锁定/);await click('unlock-object');
  await click('page-options');await click('move-down');
  const reordered=await patch(move,text);
  assert.deepEqual((await preview(reordered)).changes.map(n=>[n.pageId,n.page]),[['cover',2],['cover',2]]);
  await apply(reordered);
  await art.click();await click('format-open');
  await page.selectOption('#object-page','0');
  assert.equal((await ctx()).objects[0].id,'cover-art');
  assert.equal((await preview(await patch(move))).changes[0].pageId,'idea');
  await click('undo');await click('inspect-close');
  assert.equal((await preview(await patch(move))).changes[0].pageId,'cover');
  await jump(1);assert.equal(await object('idea-title').textContent(),'一个页面，只讲一个重点。');
  await jump(2);
  const unsafe='<img src=x onerror=alert(1)><script>not markup</script>';
  await apply(await patch({action:'text',id:'cover-title',text:unsafe}));
  assert.equal(await first.textContent(),unsafe);assert.equal(await first.locator('img,script').count(),0);await click('undo');
  await jump(5);await object('evidence-chart').dblclick();
  await page.fill('#data-grid tr:first-child input[type=number]','60');await click('save-data');
  assert.equal(await object('evidence-chart').locator('.bar-row').first().locator('span').last().textContent(),'60');
  const chart={action:'chart',id:'evidence-chart',axisMax:150,legend:'演示数据',axisTitle:'得分 / 分',
    data:[{label:'甲',value:75,color:'#223344'},{label:'乙',value:120,color:'#187767'}]};
  await apply(await patch(chart));assert.equal(await object('evidence-chart').locator('.bar-fill').first().evaluate(el=>el.style.width),'50%');
  await shot('bars');
  await jump(6);await object('model-component').click();await click('quick-params');
  const k=page.locator('[data-parameter=k]');
  const viewport=page.viewportSize(), draftRevision=await current();
  const frameWidth=await page.locator('#edit-layer .edit-frame').evaluate(el=>el.style.width);
  await k.fill('2.4');
  await page.setViewportSize({width:1260,height:780});
  await page.waitForFunction(width=>document.querySelector('#edit-layer .edit-frame').style.width!==width,frameWidth);
  assert.ok(await k.evaluate(el=>el===document.activeElement),'resize must preserve parameter focus');
  assert.equal(await k.inputValue(),'2.4');
  assert.equal(await current(),draftRevision,'resize must not commit the draft');
  await page.keyboard.press('Tab');
  assert.equal(await page.inputValue('#model-k'),'2.4');
  assert.equal((await ctx()).objects[0].params.k.value,2.4);
  await page.setViewportSize(viewport);
  await shot('parameters');
  await click('inspect-close');
  const defaults=[{action:'component',id:'model-component',params:{k:3,mid:1}},
    {action:'component',id:'spring-component',params:{damping:1.2,stiffness:12}},
    {action:'component',id:'cube-component',params:{yaw:45,pitch:-10}}];
  await apply(await patch(...defaults));
  assert.equal(await page.textContent('#model-value'),'0.5000');
  await click('undo');assert.equal(await page.inputValue('#model-k'),'2.4');
  await click('redo');assert.equal(await page.inputValue('#model-mid'),'1');
  await click('new-slide');await click('tab-insert');await click('insert-table');
  await click('add-row');await click('add-col');
  await page.fill('#data-grid tr:last-child td:last-child input','第四列');
  await shot('table');await click('save-data');
  const table=page.locator('#deck .deck-table');
  assert.equal(await table.locator('tr').count(),4);assert.equal(await table.locator('tr:last-child td:last-child').textContent(),'第四列');
  const id=await table.getAttribute('data-object-id');
  await reject(await patch(move,{action:'table',id,cells:[['a'],['b','c']]}),/等长/);
  await apply(await patch({action:'cell',id,row:1,column:1,text:'分组测试'}));
  assert.equal(await table.locator('tr').nth(1).locator('td').nth(1).textContent(),'分组测试');
  const tableOp={action:'table',id,headerFill:'#184477',cells:[['方案','得分'],['甲','75'],['乙','120']]};
  await apply(await patch(tableOp));assert.deepEqual((await ctx()).objects[0].table.cells,tableOp.cells);
  const revision=await current();const saved=await save('对象协作.html',()=>page.keyboard.press('Control+s'));
  await open(saved);assert.equal(await current(),revision);
  assert.equal(await page.inputValue('#model-k'),'3');
  assert.equal(await page.inputValue('#spring-damping'),'1.2');assert.equal(await page.inputValue('#cube-yaw'),'45');
  assert.equal(await page.textContent('#spring-damping-value'),'1.2');
  assert.equal(await page.textContent('#spring-stiffness-value'),'12');
  await jump(8);
  await click('tab-show');
  const popup=page.waitForEvent('popup');await click('presenter');const audience=await popup;
  assert.equal(await audience.textContent('#spring-damping-value'),'1.2');
  assert.equal(await audience.textContent('#spring-stiffness-value'),'12');
  await page.locator('#spring-damping').focus();await page.keyboard.press('ArrowRight');
  assert.equal(await audience.textContent('#spring-damping-value'),'1.3');
  await click('controller-end');
  assert.equal(await table.locator('tr').count(),3);assert.equal(await table.locator('th').first().textContent(),'方案');
  await jump(5);assert.equal(await object('evidence-chart').locator('[data-legend]').textContent(),'演示数据');
  for (const [width,height] of [[1280,720],[550,740]]) {
    await page.setViewportSize({width,height});await object('evidence-chart').click();
    await click('tab-review');await click('review-agent');
    await page.fill('#agent-input',JSON.stringify(await patch(chart)));await click('agent-preview');
    const b=await page.locator('#agent-apply').boundingBox();assert(b.x+b.width<=width && b.y+b.height<=height);
    await shot('review-'+width);await page.keyboard.press('Escape');
  }
  await page.evaluate(()=>htmlDeck.prepareExport({index:5,step:'all'}));
  assert.equal(await page.inputValue('#model-k'),'3');assert.equal(await page.textContent('#model-value'),'0.5000');
  await page.evaluate(()=>htmlDeck.prepareExport({index:7,step:'all'}));
  assert.equal(await page.inputValue('#spring-damping'),'1.2');
  assert.equal(await page.textContent('#spring-damping-value'),'1.2');
  await exportDeck({'--html':saved,'--output-dir':path.join(dir,'export'),'--pages':'2,5-8'});
  const nested=path.join(dir,'nested.html');
  await fs.writeFile(nested,(await fs.readFile(template,'utf8')).replace('把想法<br>','把想法<script>window.samplePrivate="private body"</script><br>'));
  await open(nested);
  await first.dblclick();
  assert.equal(await first.getAttribute('contenteditable'),null);
  await assert.rejects(ctx(),/复杂文字/);
  await reject(await patch(move,{...text,find:'private body',text:'replacement'}),/不支持/);
  const untouched=await save('safe.html');await open(untouched);
  assert.equal(await page.evaluate(()=>window.samplePrivate),'private body');
  near(await art.evaluate(n=>n.offsetLeft),1026);
});
console.log('PASS: scoped context, atomic rejection, stale revisions, preview, batch undo, data editor, model defaults, reorder, reopen and export.');
