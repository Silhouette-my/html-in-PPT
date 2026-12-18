import path from 'node:path';

const OFFICE='http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const EMU=914400, PX_EMU=9144; // 100 design px per inch.
const fail=(where,message)=>{throw new Error(`Hybrid PPTX validation failed at ${where}: ${message}`);};
const unescapeXml=s=>s.replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
function xml(source,where){
  if(typeof source!=='string'||source.length>50_000_000)fail(where,'missing or oversized XML part');
  const root={name:'#document',attrs:{},children:[],text:''}, stack=[root];
  const tokens=source.match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<![^>]*>|<[^>]+>|[^<]+/g)||[];
  for(const token of tokens){
    if(token.startsWith('<!--')||token.startsWith('<?')||token.startsWith('<!'))continue;
    if(token.startsWith('</')){if(stack.length===1)fail(where,'unexpected closing XML tag');stack.pop();continue;}
    if(token.startsWith('<')){
      const name=token.match(/^<\s*([^\s/>]+)/)?.[1];if(!name)fail(where,'invalid XML tag');
      const attrs={};for(const m of token.matchAll(/([^\s=<>/]+)\s*=\s*(["'])(.*?)\2/g))attrs[m[1]]=unescapeXml(m[3]);
      const node={name,local:name.split(':').at(-1),attrs,children:[],text:''};stack.at(-1).children.push(node);
      if(!/\/\s*>$/.test(token))stack.push(node);
    }else stack.at(-1).text+=unescapeXml(token);
  }
  if(stack.length!==1)fail(where,'unclosed XML element');
  if(root.children.length!==1)fail(where,'XML document must have one root element');return root.children[0];
}
const kids=(n,name)=>n.children.filter(c=>c.local===name);
const one=(n,name,where,required=true)=>{const found=kids(n,name);if(required&&found.length!==1)fail(where,`expected one ${name}, found ${found.length}`);if(found.length>1)fail(where,`duplicate ${name}`);return found[0];};
const all=(n,name)=>{const out=[];const walk=x=>{for(const c of x.children){if(!name||c.local===name)out.push(c);walk(c);}};walk(n);return out;};
const first=(n,name)=>all(n,name)[0];
const textOf=n=>n? n.text+ n.children.map(textOf).join(''):'';
const norm=s=>s.replace(/\r\n?/g,'\n');
async function part(zip,name,where=name){const file=zip.file(name);if(!file)fail(where,`missing package part ${name}`);return file.async('string');}
async function rels(zip,name,where){const root=xml(await part(zip,name,where),where);if(root.local!=='Relationships')fail(where,'invalid relationships part');return kids(root,'Relationship').map(r=>r.attrs);}
function resolvePart(from, target){const joined=target.startsWith('/')?path.posix.normalize(target.slice(1)):path.posix.normalize(path.posix.join(path.posix.dirname(from),target));return joined.startsWith('../')||joined==='..'?null:joined;}
function sameNumber(a,b,tol=2){return Number.isFinite(a)&&Math.abs(a-b)<=tol;}
function textRuns(node){return all(node,'t').map(n=>n.text).join('');}
function expectName(node,expected,where){const nv=one(node,'nvSpPr',where,false)||one(node,'nvPicPr',where,false)||one(node,'nvGraphicFramePr',where,false);if(!nv)fail(where,'missing non-visual properties');const c=one(nv,'cNvPr',where);if(c.attrs.name!==expected)fail(where,`expected object name ${expected}, got ${c.attrs.name||'empty'}`);return c;}
function transform(node,where){
  const pr=one(node,'spPr',where,false)||one(node,'grpSpPr',where,false)||node;
  const xf=one(pr,'xfrm',where,false)||one(node,'xfrm',where,false);
  if(!xf)return null;
  const off=one(xf,'off',where),ext=one(xf,'ext',where),x=Number(off.attrs.x)/PX_EMU,y=Number(off.attrs.y)/PX_EMU,w=Number(ext.attrs.cx)/PX_EMU,h=Number(ext.attrs.cy)/PX_EMU;
  const rot=Number(xf.attrs.rot||0)/60000;
  if(![x,y,w,h,rot].every(Number.isFinite))fail(where,'non-finite geometry');
  return {x,y,w,h,angle:rot};
}
function checkGeometry(actual,layer,page,where){
  const wanted={x:layer.x,y:layer.y,w:layer.w,h:layer.h,angle:layer.angle||0};
  if(!actual)fail(where,'missing geometry');
  for(const key of ['x','y','w','h'])if(!Number.isFinite(wanted[key])||!sameNumber(actual[key],wanted[key],2))fail(where,`${key} mismatch: expected ${wanted[key]}, got ${actual[key]}`);
  if(!Number.isFinite(wanted.angle)||Math.abs(((actual.angle-wanted.angle+540)%360)-180)>.1)fail(where,`angle mismatch: expected ${wanted.angle}, got ${actual.angle}`);
  if(layer.type==='line'&&layer.h===0){if(actual.h>2)fail(where,'line must have near-zero height');}
  else if(wanted.w<=0||wanted.h<=0)fail(where,'non-line object has non-positive dimensions');
  if(actual.x < -2||actual.y < -2||actual.x+actual.w>page.width+2||actual.y+actual.h>page.height+2)fail(where,'object bounds exceed slide');
}
function objectNodes(tree){return tree.children.filter(n=>['sp','pic','graphicFrame'].includes(n.local));}
function uniqueId(container){const ids=all(container,'cNvPr').map(n=>n.attrs.id);if(new Set(ids).size!==ids.length)fail('package','duplicate non-visual object id');}

/** Validate the independent OOXML contract for mixed native/image slides. */
export async function validateHybrid(zip,{pages,notes,target,width,height}){
  if(!Array.isArray(pages)||!pages.length)fail('input','pages must be a nonempty array');
  if(!Array.isArray(notes)||notes.length!==pages.length)fail('input','notes must match page count');
  if(typeof target!=='string'||!target)fail('input','a real first-slide link target is required');
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)fail('input','invalid slide dimensions');
  for(const [i,page] of pages.entries())if(!page||!Array.isArray(page.layers))fail(`input page ${i+1}`,'layers must be an array');
  const presentation=xml(await part(zip,'ppt/presentation.xml'),'ppt/presentation.xml');
  const sz=one(presentation,'sldSz','ppt/presentation.xml'),slideW=Number(sz.attrs.cx)/EMU,slideH=Number(sz.attrs.cy)/EMU;
  if(!sameNumber(slideW,width/100,.001)||!sameNumber(slideH,height/100,.001))fail('presentation size',`expected ${width/100} × ${height/100} in, got ${slideW} × ${slideH} in`);
  const list=kids(one(presentation,'sldIdLst','ppt/presentation.xml'),'sldId');
  if(list.length!==pages.length)fail('presentation',`expected ${pages.length} slides, got ${list.length}`);
  const slideParts=Object.keys(zip.files).filter(name=>/^ppt\/slides\/slide\d+\.xml$/.test(name)).sort((a,b)=>Number(a.match(/slide(\d+)/)[1])-Number(b.match(/slide(\d+)/)[1]));
  if(slideParts.length!==pages.length||slideParts.some((name,i)=>name!==`ppt/slides/slide${i+1}.xml`))fail('package',`expected exactly ${pages.length} contiguous slide parts, got ${slideParts.length}`);
  const presentationRels=await rels(zip,'ppt/_rels/presentation.xml.rels','presentation relationships');
  const presentationById=new Map(presentationRels.map(r=>[r.Id,r]));
  for(const [i,id] of list.entries()){
    const relationship=presentationById.get(id.attrs['r:id']);
    if(!relationship||relationship.Type!==OFFICE+'slide'||resolvePart('ppt/presentation.xml',relationship.Target)!==slideParts[i])fail(`presentation slide ${i+1}`,'slide relationship order does not match slideN.xml');
  }
  const contentTypes=xml(await part(zip,'[Content_Types].xml'),'[Content_Types].xml');
  const overrides=all(contentTypes,'Override').map(n=>n.attrs.PartName);
  const stats={slides:pages.length,objects:0,text:0,images:0,tables:0,charts:0,shapes:0,notes:0,linked:true};
  let coverLink=false;
  for(let i=0;i<pages.length;i++){
    const idx=i+1,where=`slide ${idx}`,slidePart=`ppt/slides/slide${idx}.xml`,slideRels=`ppt/slides/_rels/slide${idx}.xml.rels`;
    const doc=xml(await part(zip,slidePart,where),where);
    const spTree=one(one(doc,'cSld',where),'spTree',where),objects=objectNodes(spTree),layers=pages[i].layers;
    if(objects.length!==layers.length)fail(where,`expected ${layers.length} drawable layers, got ${objects.length}`);
    uniqueId(spTree);
    const relationships=await rels(zip,slideRels,where),byId=new Map(relationships.map(r=>[r.Id,r]));
    if(byId.size!==relationships.length)fail(where,'duplicate relationship ID');
    if(i===0&&(!Number.isInteger(pages[i].link)||pages[i].link<0||pages[i].link>=layers.length))fail(where,'cover link index must identify an actual object');
    for(let j=0;j<layers.length;j++){
      const layer=layers[j],node=objects[j],objectWhere=`${where} object ${j+1} (${layer.id||layer.type})`,name='HD'+(j+1);
      if(!layer||!['background','raster','image','text','rect','ellipse','line','arrow','table','chart'].includes(layer.type))fail(objectWhere,'unsupported declared layer type');
      const cNvPr=expectName(node,name,objectWhere),isShape=['text','rect','ellipse','line','arrow'].includes(layer.type);
      if(['background','raster','image'].includes(layer.type)){
        if(node.local!=='pic')fail(objectWhere,`expected picture, got ${node.local}`);stats.images++;
        if(typeof layer.data!=='string'||!/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z\d+/]+=*$/.test(layer.data))fail(objectWhere,'expected complete base64 image data URI');
        const rel=one(one(node,'blipFill',objectWhere),'blip',objectWhere).attrs['r:embed'];
        const relation=byId.get(rel);if(!relation||relation.Type!==OFFICE+'image'||relation.TargetMode==='External')fail(objectWhere,'image relationship is missing or external');
        const path=resolvePart(slidePart,relation.Target);if(!path)fail(objectWhere,'invalid image relationship target');
        const bytes=await zip.file(path)?.async('nodebuffer');if(!bytes)fail(objectWhere,`missing media ${path}`);
        const expected=Buffer.from(layer.data.slice(layer.data.indexOf(',')+1),'base64');if(!expected.equals(bytes))fail(objectWhere,'embedded media differs from source image');
        const crop=one(one(node,'blipFill',objectWhere),'srcRect',objectWhere,false),wantedCrop=layer.crop||[0,0,0,0];
        if(crop){for(const [k,expectedCrop] of ['l','t','r','b'].map((key,index)=>[key,wantedCrop[index]||0]))if(!sameNumber(Number(crop.attrs[k]||0),expectedCrop,1))fail(objectWhere,'image crop mismatch');}
        else if(wantedCrop.some(n=>Number(n)!==0))fail(objectWhere,'expected image crop is missing');
      }else if(isShape){
        if(node.local!=='sp')fail(objectWhere,`expected shape, got ${node.local}`);const geom=one(one(node,'spPr',objectWhere),'prstGeom',objectWhere).attrs.prst;
        const expected={text:'rect',rect:'rect',ellipse:'ellipse',line:'line',arrow:'rightArrow'}[layer.type];
        if(geom!==expected)fail(objectWhere,`expected ${expected} geometry, got ${geom}`);stats[layer.type==='text'?'text':'shapes']++;
        if(layer.type==='text'){
          const actual=all(one(node,'txBody',objectWhere),'p').map(textRuns).join('\n'),wanted=norm(layer.text);if(actual!==wanted)fail(objectWhere,`text mismatch: expected ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`);
          const pictures=all(node,'blip').length;if(pictures)fail(objectWhere,'native text unexpectedly contains image fill');
        }
      }else if(layer.type==='table'){
        if(node.local!=='graphicFrame')fail(objectWhere,`expected table graphicFrame, got ${node.local}`);const graphic=one(node,'graphic',objectWhere),data=one(one(graphic,'graphicData',objectWhere),'tbl',objectWhere),rows=kids(data,'tr');stats.tables++;
        if(!Array.isArray(layer.cells)||rows.length!==layer.cells.length)fail(objectWhere,'table row count mismatch');
        for(let r=0;r<rows.length;r++){const cells=kids(rows[r],'tc');if(!Array.isArray(layer.cells[r])||cells.length!==layer.cells[r].length)fail(objectWhere,`table column count mismatch on row ${r+1}`);for(let c=0;c<cells.length;c++){const actual=all(one(cells[c],'txBody',objectWhere),'p').map(textRuns).join('\n');if(actual!==norm(String(layer.cells[r][c])))fail(objectWhere,`table text mismatch at ${r+1},${c+1}`);}}
      }else{
        if(node.local!=='graphicFrame')fail(objectWhere,`expected chart graphicFrame, got ${node.local}`);const graphic=one(node,'graphic',objectWhere),gd=one(graphic,'graphicData',objectWhere);if(!gd.attrs.uri?.includes('chart'))fail(objectWhere,'graphicFrame is not a chart');
        const rel=one(gd,'chart',objectWhere).attrs['r:id'],relation=byId.get(rel);if(!relation||relation.Type!==OFFICE+'chart')fail(objectWhere,'chart relationship missing');const chartPath=resolvePart(slidePart,relation.Target);if(!chartPath)fail(objectWhere,'invalid chart target');
        const chart=xml(await part(zip,chartPath,objectWhere),chartPath),series=all(chart,'ser');if(series.length!==1)fail(objectWhere,'expected one chart series');
        const cat=one(series[0],'cat',objectWhere),val=one(series[0],'val',objectWhere),labelCache=first(cat,'strCache')||first(cat,'multiLvlStrCache')||first(cat,'numCache'),valueCache=first(val,'numCache');
        const readPoints=cache=>cache?all(cache,'pt').sort((a,b)=>Number(a.attrs.idx)-Number(b.attrs.idx)).map(point=>textOf(one(point,'v',objectWhere))):[];
        const labels=readPoints(labelCache),values=readPoints(valueCache).map(Number);
        if(!Array.isArray(layer.labels)||!Array.isArray(layer.values)||labels.length!==layer.labels.length||values.length!==layer.values.length||labels.some((v,k)=>v!==String(layer.labels[k]))||values.some((v,k)=>!sameNumber(v,Number(layer.values[k]),1e-6)))fail(objectWhere,`chart labels or values mismatch (${JSON.stringify(labels)} / ${JSON.stringify(values)})`);
        const chartRels=await rels(zip,`${path.posix.dirname(chartPath)}/_rels/${path.posix.basename(chartPath)}.rels`,objectWhere);
        const workbook=chartRels.find(r=>r.Type===OFFICE+'package'||r.Type===OFFICE+'oleObject'||r.Type.endsWith('/package'));
        if(!workbook)fail(objectWhere,'embedded workbook relationship missing');const workbookPath=resolvePart(chartPath,workbook.Target);if(!workbookPath||!zip.file(workbookPath))fail(objectWhere,'embedded workbook part missing');
        const workbookExt=path.posix.extname(workbookPath).slice(1),workbookContent=all(contentTypes,'Override').some(n=>n.attrs.PartName==='/'+workbookPath)||all(contentTypes,'Default').some(n=>n.attrs.Extension===workbookExt&&n.attrs.ContentType==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');if(!workbookContent)fail(objectWhere,'embedded workbook content type missing');
        stats.charts++;
      }
      checkGeometry(transform(node,objectWhere),layer,{width,height},objectWhere);
      if(i===0&&j===pages[i].link){const rid=cNvPr.children.find(n=>n.local==='hlinkClick')?.attrs['r:id'];if(!rid)fail(objectWhere,'cover link must be attached to the selected visible object');const link=byId.get(rid);if(!link||link.Type!==OFFICE+'hyperlink'||link.Target!==target||link.TargetMode!=='External')fail(objectWhere,'cover object hyperlink does not match target');coverLink=true;}
    }
    if(!objects.length)fail(where,'slide has no drawable layer');
    const noteRel=relationships.find(r=>r.Type===OFFICE+'notesSlide');if(!noteRel)fail(where,'native notes relationship missing');
    const notePath=resolvePart(slidePart,noteRel.Target);if(!notePath)fail(where,'invalid notes relationship');
    if(!overrides.includes('/'+notePath))fail(where,'native notes content type missing');
    const noteDoc=xml(await part(zip,notePath,where),notePath),noteRelPath=`${path.posix.dirname(notePath)}/_rels/${path.posix.basename(notePath)}.rels`;
    const noteLinks=await rels(zip,noteRelPath,where);if(!noteLinks.some(r=>r.Type===OFFICE+'slide'&&resolvePart(notePath,r.Target)===slidePart))fail(where,'notes do not relate back to this slide');
    const bodyShape=all(noteDoc,'sp').find(shape=>all(shape,'ph').some(ph=>ph.attrs.type==='body'));
    if(!bodyShape)fail(where,'notes body placeholder missing');
    const paragraphs=all(one(bodyShape,'txBody',where),'p'),actual=paragraphs.map(textRuns).join('\n');
    if(norm(actual)!==norm(String(notes[i])))fail(where,`native note mismatch: expected ${JSON.stringify(notes[i])}, got ${JSON.stringify(actual)}`);
    stats.notes++;
  }
  if(!coverLink)fail('cover','missing real visible-object hyperlink');
  stats.objects=pages.reduce((n,p)=>n+p.layers.length,0);stats.slideWidth=width;stats.slideHeight=height;
  return stats;
}
