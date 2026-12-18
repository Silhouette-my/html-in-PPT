// Executed in the same Playwright page that produced the reference screenshot.
// Keep the original layout in place: opacity masks remove paint, not layout boxes.
function measureScene() {
  const slide = document.querySelector('#deck > .slide.active');
  const nodes = [...slide.querySelectorAll('[data-object-id]')];
  const css = el => getComputedStyle(el);
  const bounds = el => {
    const { x, y, width: w, height: h } = el.getBoundingClientRect();
    return { x, y, w, h, angle: 0 };
  };
  const num = v => parseFloat(v) || 0;
  const failed = reason => ({ model: { reason } });
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function paint(value, opacity = 1) {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = value; canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return { color: [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase(),
      transparency: Math.round(100 - opacity * a * 100 / 255) };
  }
  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  function visible(el) {
    for (let n = el; n && n !== slide; n = n.parentElement) {
      const s = css(n);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0 || n.classList.contains('step-hidden')) return false;
    }
    return true;
  }
  function unsupportedBlend(s) {
    return s.mixBlendMode !== 'normal' || s.backdropFilter !== 'none' || s.backgroundBlendMode !== 'normal';
  }
  if (!nodes.length) return failed('页面未标注语义对象，保留完整画面。');
  if (new Set(nodes.map(el => el.dataset.objectId)).size !== nodes.length || nodes.some(n => !n.dataset.objectId || n.querySelector('[data-object-id]'))) {
    return failed('对象标识缺失、重复或嵌套，无法安全拆层。');
  }
  if ([slide, ...slide.querySelectorAll('*')].some(el => visible(el) && unsupportedBlend(css(el)))) {
    return failed('存在背景滤镜或跨层混合效果，需整体合成。');
  }
  const fontCache = new Map();
  function fontFace(style, value) {
    const chinese = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/u.test(value);
    const key = style.fontFamily + ':' + chinese;
    if (fontCache.has(key)) return fontCache.get(key);
    const families = style.fontFamily.split(',').map(s => s.trim().replace(/^["']|["']$/g, ''));
    // Office for Mac can render PingFang as missing-glyph boxes on chart/table
    // pages. Use Office's own simplified-Chinese faces on both desktop platforms.
    if (chinese) {
      const name=/^(Songti SC|SimSun|serif)$/i.test(families[0])?'SimSun':'Microsoft YaHei';
      fontCache.set(key,name);return name;
    }
    // Look up actual local faces rather than emitting a CSS fallback list in DrawingML.
    const sample = 'wiMm12034xy';
    const width = name => { canvas.font = '38px ' + name; return canvas.measureText(sample).width; };
    const reference = width('monospace');
    let face = families.find(name => !['serif', 'sans-serif', 'system-ui', 'monospace'].includes(name) &&
      /^[\p{L}\p{N} ._-]+$/u.test(name) && !/^(PingFang SC|Songti SC)$/.test(name) &&
      Math.abs(width('"'+name+'", monospace') - reference) > .1);
    if (!face) {
      face = families[0] === 'serif' ? 'Times New Roman' : 'Arial';
    }
    fontCache.set(key, face);
    return face;
  }
  function font(el, value, opacity) {
    const s = css(el);
    return { face: fontFace(s, value), size: num(s.fontSize), bold: num(s.fontWeight) >= 600,
      italic: s.fontStyle === 'italic', underline: s.textDecorationLine.includes('underline'),
      spacing: num(s.letterSpacing), ...paint(s.color, opacity) };
  }
  // Browser visual line breaks become native paragraphs. Consecutive characters
  // with the same face/style remain a single run, including local emphasis.
  function textLayer(el, id, box) {
    const s = css(el);
    if (el.querySelector('script,style,iframe,svg,math,img,canvas,video,input,button,table,li,a,[data-interactive]') ||
        [...el.querySelectorAll('*')].some(n => !['SPAN','B','I','U','STRONG','EM','SMALL','FONT','BR','MARK'].includes(n.tagName) ||
          css(n).display !== 'inline' || num(css(n).opacity) !== 1 || css(n).backgroundColor !== 'rgba(0, 0, 0, 0)')) return null;
    if (s.textShadow !== 'none' || s.writingMode !== 'horizontal-tb' || s.direction !== 'ltr' ||
        s.textTransform !== 'none' || num(s.textIndent) || num(s.borderRadius) || s.textAlign === 'justify') return null;
    const opacity = Number(s.opacity);
    const lines = [[]], range = document.createRange();
    let last = null;
    const newline = () => { lines.push([]); last = null; };
    function read(n) {
      if (n.nodeType === 1 && n.tagName === 'BR') {newline();return;}
      if (n.nodeType !== 3) {for (const child of n.childNodes) read(child);return;}
      if (!visible(n.parentElement)) return;
      const face = font(n.parentElement, n.data, opacity);
      if (face.size < 1 || face.size > 550) return;
      let start = 0, run;
      for (const char of n.data) {
        range.setStart(n, start); start += char.length; range.setEnd(n, start);
        if (char === '\n' && s.whiteSpace.startsWith('pre')) {newline();run=null;continue;}
        const r = range.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (last && r.top >= last.bottom - 1 && r.left < last.right + 1) {newline();run=null;}
        if (!run) {run={ ...face, text:'' };lines.at(-1).push(run);}
        run.text += /\s/u.test(char) && !s.whiteSpace.startsWith('pre') ? ' ' : char;
        last = r;
      }
    }
    read(el);
    const text = lines.map(line => line.map(r => r.text).join('')).join('\n');
    if (!text.trim() || lines.some(line => !line.length)) return null;
    const lh = num(s.lineHeight) || (lines.length === 1 ? box.h - num(s.paddingTop) - num(s.paddingBottom) : num(s.fontSize) * 1.2);
    const align = ['center','right','end'].includes(s.textAlign) ? (s.textAlign === 'center' ? 'center':'right'):'left';
    return { ...box, id, type:'text', text, lines, lineHeight:lh, align,
      margins:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft].map(num),
      fill:paint(s.backgroundColor,opacity), border:stroke(s, opacity) };
  }
  function stroke(s, opacity) {
    return { width:num(s.borderTopWidth), ...paint(s.borderTopColor,opacity) };
  }
  function plain(el, s) {
    return s.transform==='none' && s.translate==='none' && s.filter==='none' &&
      s.maskImage==='none' && s.backgroundImage==='none' && s.boxShadow==='none' &&
      [':before',':after'].every(p=>['none','normal'].includes(getComputedStyle(el,p).content));
  }
  function tableLayer(el, id, box) {
    const table=el.querySelector(':scope > table');
    if (!table || box.angle || num(css(el).opacity)!==1 || table.querySelector('table,img,svg,[colspan],[rowspan]')) return null;
    const rows=[...table.rows];
    if (!rows.length || !rows[0].cells.length || rows.some(r=>r.cells.length!==rows[0].cells.length)) return null;
    const geometry=bounds(table), scale=geometry.w/table.offsetWidth;
    const cells=rows.map(row=>[...row.cells].map(c=>c.textContent));
    const cellStyles=rows.map(row=>[...row.cells].map(c=>{
      const s=css(c);
      let color='FFFFFF';
      for (let p=c;p && p!==el;p=p.parentElement) {
        const fill=paint(css(p).backgroundColor);
        if (fill.transparency===0) {color=fill.color;break;}
      }
      return { ...font(c,c.textContent,1), fill:color, border:stroke(s,1),
        margins:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft].map(num),
        align:['center','right'].includes(s.textAlign)?s.textAlign:'left' };
    }));
    return { ...geometry,id,type:'table',cells,cellStyles,scale,
      colW:[...rows[0].cells].map(c=>bounds(c).w),rowH:rows.map(r=>bounds(r).h) };
  }
  function chartLayers(el, id, box) {
    const rows=[...el.querySelectorAll(':scope > .bar-row')];
    const legend=el.querySelector('[data-legend]'), max=Number(el.querySelector('[data-axis-max]')?.textContent);
    if (el.dataset.chartKind!=='bar' || !rows.length || !legend || !max || box.angle || num(css(el).opacity)!==1 || css(el).scale!=='none' && !/^1(?: 1)?$/.test(css(el).scale)) return null;
    const labels=rows.map(r=>r.firstElementChild.textContent), values=rows.map(r=>Number(r.lastElementChild.textContent));
    if (values.some(n=>!Number.isFinite(n)||n<0||n>max)) return null;
    const colors=rows.map(r=>paint(css(r.querySelector('.bar-fill')).backgroundColor).color);
    const first=bounds(rows[0]), last=bounds(rows.at(-1)), header=el.querySelector('.chart-label'), foot=el.querySelector('.chart-source');
    const top=bounds(header).y+bounds(header).h+5, bottom=foot?bounds(foot).y-5:Math.min(box.y+box.h,last.y+last.h+20);
    // innerText inserts artificial newlines between the flex label's spans.
    const label=header.textContent.replace(/\s+/g,' ').trim();
    const nativeLabel=(n,value,suffix)=>{
      const cs=css(n);
      return {...bounds(n),type:'text',id:id+suffix,text:value,lines:[[{...font(n,value,1),text:value}]],lineHeight:bounds(n).h,
        align:'left',margins:[0,0,0,0],fill:paint('transparent'),border:stroke(cs,1)};
    };
    return [{...box,id:id+'-paper',type:'rect',fill:paint(css(el).backgroundColor),border:stroke(css(el),1)},
      nativeLabel(header,label,'-caption'),
      {id,type:'chart',x:first.x,y:top,w:first.w,h:bottom-top,angle:0,labels,values,colors,max,
        legend:legend.textContent,font:font(rows[0],labels.join(''),1)},
      ...(foot?[nativeLabel(foot,foot.textContent,'-source')]:[])];
  }
  function native(el, id, box, s) {
    if (!plain(el,s)) return null;
    const type=el.dataset.objectType, opacity=Number(s.opacity), shape=el.dataset.shape;
    if (s.clipPath!=='none' && !(type==='shape' && shape==='arrow')) return null;
    if (['text','image','shape'].includes(type) && !['none','1','1 1'].includes(s.scale)) return null;
    if (type==='text') {
      const layer=textLayer(el,id,box);
      return layer?[layer]:null;
    }
    if (type==='image' && el.tagName==='IMG' && /^data:image\/(png|jpeg);base64,/i.test(el.src) && !num(s.borderRadius) && !num(s.borderWidth)) {
      const image={...box,id,type,data:el.src,transparency:Math.round(100-opacity*100)};
      if (s.objectFit==='cover') {
        const positions=s.objectPosition.split(' ');
        if (positions.some(n=>!n.endsWith('%'))) return null;
        const scale=Math.max(box.w/el.naturalWidth,box.h/el.naturalHeight);
        const x=1-box.w/(el.naturalWidth*scale), y=1-box.h/(el.naturalHeight*scale);
        const l=x*num(positions[0])/100,t=y*num(positions[1])/100;
        image.crop=[l,t,x-l,y-t].map(n=>Math.max(0,Math.round(n*100000)));
      } else if (s.objectFit!=='fill') return null;
      return [image];
    }
    if (type==='shape' && ['rect','ellipse','line','arrow'].includes(shape) && !el.textContent.trim() && !el.children.length &&
        (shape==='ellipse'||!num(s.borderRadius))) {
      const fill=paint(s.backgroundColor,opacity);
      if (shape==='line') return [{...box,id,type:'line',y:box.y+box.h/2,h:0,border:{...fill,width:box.h}}];
      return [{...box,id,type:shape,fill,border:stroke(s,opacity)}];
    }
    if (type==='table') {const table=tableLayer(el,id,box);return table?[table]:null;}
    if (type==='chart') return chartLayers(el,id,box);
    return null;
  }
  const entries=[];
  for (const [index,el] of nodes.entries()) {
    if (!visible(el)) continue;
    const id=el.dataset.objectId,s=css(el),raw=bounds(el);
    if (!raw.w || !raw.h || !overlaps(raw,{x:0,y:0,w:1600,h:900})) continue;
    let reason;
    for (let p=el.parentElement;p!==slide;p=p.parentElement) {
      const parent=css(p);
      if (parent.transform!=='none'||parent.filter!=='none'||num(parent.opacity)!==1||parent.clipPath!=='none'||
        parent.overflow!=='visible'||parent.rotate!=='none'||parent.scale!=='none') {
        reason='父容器含裁切、透明度或变换，保留组合后的像素。';break;
      }
    }
    const z=Number(s.zIndex)||0;
    const rank=z<0?-1:z>0?2:s.position!=='static'||s.transform!=='none'||s.rotate!=='none'||num(s.opacity)<1?1:0;
    const angle=num(s.rotate);
    if (raw.x<-.5 || raw.y<-.5 || raw.x+raw.w>1600.5 || raw.y+raw.h>900.5) reason='对象超出画布，保留可见部分。';
    const original=el.getAttribute('style');
    let layers;
    try {
      if (angle) el.style.setProperty('rotate','none','important');
      if (!reason) layers=native(el,id,{...bounds(el),angle},s);
    } finally {
      if (angle) {if (original===null) el.removeAttribute('style');else el.setAttribute('style',original);}
    }
    if (!layers && !reason) reason=({svg:'SVG 关系图保留为静态图。',graphic:'复合 HTML 图形保留为静态图。',
      component:'交互组件使用导出就绪时的静态图。',image:'图片含圆角、滤镜或不支持的编码，保留可见像素。',
      table:'复杂表格、跨行列或旋转表格。',chart:'自定义或变换后的图表。'})[el.dataset.objectType]||
      '样式含阴影、复杂文本、裁切或未支持的绘制方式。';
    entries.push({id,index,rank,z,raw,layers,reason,title:el.hasAttribute('data-slide-title')});
  }
  // A static decoration painted over a native object cannot be flattened underneath it.
  for (const el of slide.querySelectorAll('*')) {
    if (el.closest('[data-object-id],.speaker-note,[data-flow-slot]') || !visible(el)) continue;
    const s=css(el);
    if (!['absolute','fixed','sticky'].includes(s.position) && s.zIndex==='auto') continue;
    const r=bounds(el);
    for (const entry of entries) {
      const obj=nodes[entry.index];
      if (el.contains(obj) || !overlaps(r,entry.raw)) continue;
      const x=(Math.max(r.x,entry.raw.x)+Math.min(r.x+r.w,entry.raw.x+entry.raw.w))/2;
      const y=(Math.max(r.y,entry.raw.y)+Math.min(r.y+r.h,entry.raw.y+entry.raw.h))/2;
      const stack=document.elementsFromPoint(x,y);
      if (stack.includes(obj) && stack.includes(el) && stack.indexOf(el)<stack.indexOf(obj)) {
        return failed('未标注前景遮挡 '+entry.id+'，整页保留以避免错层。');
      }
    }
  }
  entries.sort((a,b)=>a.rank-b.rank||a.z-b.z||a.index-b.index);
  const saved=new Map();
  function override(el,key,value) {
    if (!saved.has(el)) saved.set(el,el.getAttribute('style'));
    el.style.setProperty(key,value,'important');
  }
  function restore() {
    for (const [el,style] of saved) {
      if (style===null) el.removeAttribute('style');else el.setAttribute('style',style);
    }
    saved.clear();
  }
  function mask(index) {
    restore();
    if (index===-1) {
      for(const {index:i} of entries) override(nodes[i],'opacity','0');
      return;
    }
    for (let el=nodes[index];el.parentElement;el=el.parentElement) {
      const parent=el.parentElement;
      for (const other of parent.children) if (other!==el && other.namespaceURI==='http://www.w3.org/1999/xhtml') override(other,'opacity','0');
      override(parent,'background','transparent');override(parent,'box-shadow','none');override(parent,'border-color','transparent');
    }
  }
  return {model:{entries},mask,restore};
}

// Trim alpha, not the DOM box: this preserves shadows and overflowing SVG strokes.
async function cropLayer(png) {
  const img=new Image();img.src=png;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
  const {data}=ctx.getImageData(0,0,img.width,img.height);
  let left=img.width,top=img.height,right=-1,bottom=-1;
  for(let y=0,idx=3;y<img.height;y++) for(let x=0;x<img.width;x++,idx+=4) {
    if(!data[idx]) continue;
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  }
  if (right<left) return null;
  const w=right-left+1,h=bottom-top+1;
  canvas.width=w;canvas.height=h;ctx.drawImage(img,-left,-top);
  return {x:left,y:top,w,h,angle:0,data:canvas.toDataURL()};
}

const png = bytes => 'data:image/png;base64,'+bytes.toString('base64');
const background = bytes => ({type:'background',id:'background',x:0,y:0,w:1600,h:900,angle:0,data:png(bytes)});

export async function captureHybrid(page, screenshot) {
  const scene=await page.evaluateHandle(measureScene);
  try {
    const {entries,reason}=await scene.evaluate(s=>s.model);
    if (reason) return {layers:[background(screenshot)],fallbacks:[{scope:'page',reason}],link:0};
    await scene.evaluate(s=>s.mask(-1));
    const layers=[background(await page.screenshot({animations:'disabled'}))], fallbacks=[];
    let link;
    for (const entry of entries) {
      if (entry.layers) {
        if (entry.title) link=layers.length;
        layers.push(...entry.layers);continue;
      }
      await scene.evaluate((s,index)=>s.mask(index),entry.index);
      const data=await page.screenshot({animations:'disabled',omitBackground:true});
      const crop=await page.evaluate(cropLayer,png(data));
      if (!crop) continue;
      fallbacks.push({scope:'object',id:entry.id,reason:entry.reason});
      layers.push({id:entry.id,type:'raster',...crop});
    }
    return {layers,fallbacks,link:link??(layers.length>1?1:0)};
  } finally {
    await scene.evaluate(s=>s.restore?.());await scene.dispose();
  }
}

export function hybridReport({layers,link,fallbacks},index) {
  const objects=layers.map(({id,type,x,y,w,h,angle},i)=>({id,type,name:'HD'+(i+1),x,y,w,h,angle}));
  return {objects,fallbacks,...(index===0?{linkObject:objects[link].name,linkId:objects[link].id}:{})};
}
