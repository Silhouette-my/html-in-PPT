import assert from 'node:assert/strict';
import PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import { validateHybrid } from './hybrid_validation.mjs';

const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pWQAAAAASUVORK5CYII=';
const layers=[
  {type:'background',id:'paper',x:0,y:0,w:1600,h:900,angle:0,data:image},
  {type:'text',id:'title',x:100,y:100,w:400,h:80,angle:-30,text:'中文标题\n第二行'},
  {type:'ellipse',id:'circle',x:600,y:110,w:100,h:100,angle:0},
  {type:'line',id:'divider',x:100,y:300,w:240,h:0,angle:0},
  {type:'arrow',id:'arrow',x:400,y:280,w:150,h:55,angle:0},
  {type:'table',id:'grid',x:100,y:400,w:420,h:160,angle:0,cells:[['名称','数值'],['甲','2'],['乙','5']]},
  {type:'chart',id:'bars',x:650,y:400,w:550,h:350,angle:0,labels:['甲','乙'],values:[2,5]}
];
async function fixture(crop){
  const pptx=new PptxGenJS();pptx.defineLayout({name:'HYBRID_TEST',width:16,height:9});pptx.layout='HYBRID_TEST';
  const slide=pptx.addSlide();
  slide.addImage({data:image,x:0,y:0,w:16,h:9,objectName:'HD1',hyperlink:{url:'deck.html'}});
  slide.addText('中文标题\n第二行',{x:1,y:1,w:4,h:.8,rotate:330,fontFace:'Arial',fontSize:24,objectName:'HD2'});
  slide.addShape(pptx.ShapeType.ellipse,{x:6,y:1.1,w:1,h:1,objectName:'HD3'});
  slide.addShape(pptx.ShapeType.line,{x:1,y:3,w:2.4,h:0,line:{color:'555555'},objectName:'HD4'});
  slide.addShape(pptx.ShapeType.rightArrow,{x:4,y:2.8,w:1.5,h:.55,objectName:'HD5'});
  slide.addTable(layers[5].cells,{x:1,y:4,w:4.2,h:1.6,objectName:'HD6'});
  slide.addChart(pptx.ChartType.bar,[{name:'Series',labels:['甲','乙'],values:[2,5]}],{x:6.5,y:4,w:5.5,h:3.5,objectName:'HD7',showLegend:false,showValue:false});
  slide.addNotes('第一页备注\n含中文段落');
  const zip=await JSZip.loadAsync(await pptx.write({outputType:'nodebuffer'}));
  // PptxGenJS currently reuses id=2 for its first table; the exporter must
  // normalize non-visual IDs before this independent validation stage.
  let slideXml=await zip.file('ppt/slides/slide1.xml').async('string');
  slideXml=slideXml.replace(/(<p:cNvPr id=")2(" name="HD6")/, '$1'+'10'+'$2');
  if(crop)slideXml=slideXml.replace('</a:blip>',`</a:blip><a:srcRect l="${crop[0]}" t="${crop[1]}" r="${crop[2]}" b="${crop[3]}"/>`);
  zip.file('ppt/slides/slide1.xml',slideXml);return zip;
}
const zip=await fixture();
const result=await validateHybrid(zip,{pages:[{layers,link:0}],notes:['第一页备注\n含中文段落'],target:'deck.html',width:1600,height:900});
assert.deepEqual(result,{slides:1,objects:7,text:1,images:1,tables:1,charts:1,shapes:3,notes:1,linked:true,slideWidth:1600,slideHeight:900});
async function corrupt(change,expected,validationLayers=layers,crop){
  const broken=await fixture(crop);await change(broken);
  await assert.rejects(validateHybrid(broken,{pages:[{layers:validationLayers,link:0}],notes:['第一页备注\n含中文段落'],target:'deck.html',width:1600,height:900}),expected);
}
await corrupt(async z=>{const s=z.file('ppt/slides/slide1.xml');const xml=await s.async('string');z.file('ppt/slides/slide1.xml',xml.replace('name="HD2"','name="wrong"'));},/object name/);
await corrupt(async z=>{const s=z.file('ppt/slides/_rels/slide1.xml.rels');const xml=await s.async('string');z.file('ppt/slides/_rels/slide1.xml.rels',xml.replace('Target="deck.html"','Target="wrong.html"'));},/hyperlink/);
await corrupt(async z=>{const s=z.file('ppt/slides/slide1.xml');const x=await s.async('string');z.file('ppt/slides/slide1.xml',x.replace('id="10" name="HD6"','id="2" name="HD6"'));},/duplicate non-visual object id/);
await corrupt(async z=>{const s=z.file('ppt/notesSlides/notesSlide1.xml');const x=await s.async('string');z.file('ppt/notesSlides/notesSlide1.xml',x.replace('第一页备注','错误备注'));},/native note mismatch/);
await corrupt(async z=>{const name=Object.keys(z.files).find(p=>p.startsWith('ppt/embeddings/')&&p.endsWith('.xlsx'));assert(name);z.remove(name);},/embedded workbook part missing/);
const crop=[1000,2000,3000,4000],croppedLayers=[{...layers[0],crop},...layers.slice(1)];
await corrupt(async z=>{let x=await z.file('ppt/slides/slide1.xml').async('string');assert(x.includes('<a:srcRect l="1000" t="2000" r="3000" b="4000"/>'));x=x.replace('<a:srcRect l="1000" t="2000" r="3000" b="4000"/>','<a:srcRect l="1010" t="2000" r="3000" b="4000"/>');z.file('ppt/slides/slide1.xml',x);},/image crop mismatch/,croppedLayers,crop);
const cropZip=await fixture(crop);
await validateHybrid(cropZip,{pages:[{layers:croppedLayers,link:0}],notes:['第一页备注\n含中文段落'],target:'deck.html',width:1600,height:900});
await corrupt(async z=>{let x=await z.file('ppt/slides/slide1.xml').async('string');x=x.replace('rot="19800000"','rot="18000000"');z.file('ppt/slides/slide1.xml',x);},/angle mismatch/);
await corrupt(async z=>{const name='ppt/_rels/presentation.xml.rels';let x=await z.file(name).async('string');x=x.replace('slide1.xml','slide2.xml');z.file(name,x);},/relationship order/);
await corrupt(async z=>{const x=await z.file('ppt/slides/slide1.xml').async('string');z.file('ppt/slides/slide2.xml',x);},/exactly 1 contiguous slide parts/);
console.log('PASS: hybrid OOXML types, crop, text rotation, slide mapping, table, chart, workbook, notes and cover hyperlink; corrupt package parts are rejected.');
