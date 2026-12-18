#!/usr/bin/env node
// A reproducible dual-mode fixture built from the same self-contained template.
// Reuse the actual sample photograph, chart and simulator; no new runtime.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function makeHybridExample(output) {
  if (!output || path.extname(output).toLowerCase()!=='.html') {
    throw new Error('Use: node scripts/hybrid_example.mjs <new-deck.html>');
  }
  const assets=new URL('../assets/',import.meta.url);
  const [template,photo]=await Promise.all([
    fs.readFile(new URL('deck-template.html',assets),'utf8'),
    fs.readFile(new URL('screenshots/live-chart.jpg',assets))
  ]);
  const start=template.indexOf('<!-- DECK CONTENT START');
  const end=template.indexOf('<!-- DECK CONTENT END -->');
  const body=template.slice(start,end);
  const sample=id=>{
    const section=[...body.matchAll(/<section class="slide[\s\S]*?<\/section>/g)].find(m=>m[0].includes('data-slide-id="'+id+'"'));
    if (!section) throw new Error('Missing sample slide: '+id);
    return section[0];
  };
  const footer=(caption,n)=>`<footer class="slide-footer"><span>${caption}</span><span data-page-number>0${n} / 04</span></footer>`;
  const cover=sample('cover')
    .replace('HTML DECK / A PRESENTATION STARTER','HTML DECK / 2.3')
    .replace('把想法<br>讲清楚','一份文稿，<br>两种用法')
    .replace('用 HTML 的表达力，<br>保留幻灯片熟悉的演讲节奏。','用 HTML 演示实验，<br>在 PowerPoint 里继续改稿。')
    .replace('大学课堂演示 · 可替换模板<br>你的姓名 / 课程名称 / 日期','双击标题改字，或拖动右侧图形。')
    .replace(/<footer[\s\S]*?<\/aside>/,footer('HTML 与 PPTX · 同源示例',1)+
      '<aside class="speaker-note"><p>同一份 HTML 可以用于课堂演示，也能导出两种 PPTX。先让大家看标题里不同颜色的句号。</p><p data-cue="操作提示">在混合版中拖动原生标题，确认背景没有重复的文字。</p></aside>');
  const chart=sample('evidence').match(/<div data-object-id="evidence-chart"[\s\S]*?<\/p><\/div>/)?.[0];
  if (!chart) throw new Error('Missing sample chart.');
  const evidence=`<section class="slide" data-slide-id="evidence" data-title="查数值看表，比较差距看图">
  <div class="eyebrow" data-object-type="text" data-object-name="章节" data-object-id="evidence-label">01 / DATA</div>
  <h2 data-slide-title data-object-id="evidence-title" data-object-name="主标题" data-object-type="text">查数值看表，比较差距看图。</h2>
  <p class="lead" data-object-id="evidence-lead" data-object-type="text" data-object-name="导语">三组示意评分，分别用表格和条形图呈现。</p>
  <div class="deck-table" data-object-type="table" data-object-id="scores" data-object-name="评分表" data-layout="free" style="left:88px;top:340px;width:490px;height:305px">
    <table style="--head-fill:#315d59;--row-fill:#edf2ef;--grid-stroke:#c8d2cc;font-size:26px"><tbody>
      <tr><th>方案</th><th>评分 / 分</th></tr>
      <tr><td>方案 A</td><td>42</td></tr><tr><td>方案 B</td><td>65</td></tr><tr><td>方案 C</td><td>78</td></tr>
    </tbody></table>
  </div>
  ${chart.replace('<div data-object-id="evidence-chart"','<div data-object-id="evidence-chart" data-step="1" data-layout="free" style="left:648px;top:314px;width:864px;height:392px"')}
  ${footer('示意数据 · 满分 100 分 · 非实验结论',2)}
  <aside class="speaker-note"><p>先读表，说出三个数值。</p><ul><li>按下一步显示条形图。</li><li>比较 A 到 B 与 B 到 C 的差距。</li></ul><p data-cue="操作提示">HTML 中双击表格或图表可编辑数据。两者是相互独立的对象。</p></aside>
</section>`;
  const picture=`<section class="slide" data-slide-id="picture" data-title="图片可以替换，标注可以移动">
  <div class="eyebrow" data-object-type="text" data-object-name="章节" data-object-id="picture-label">02 / IMAGE &amp; ANNOTATION</div>
  <h2 data-slide-title data-object-id="picture-title" data-object-name="主标题" data-object-type="text">图片可以替换，标注可以移动。</h2>
  <div class="deck-shape" data-object-type="shape" data-object-name="衬底" data-object-id="picture-rect" data-shape="rect" data-layout="free" style="left:106px;top:250px;width:844px;height:528px;background:#2d3934;opacity:.82"></div>
  <img class="deck-image" data-object-type="image" data-object-id="photo" data-object-name="曲线演示截图" data-layout="free" style="left:88px;top:232px;width:844px;height:528px" alt="示例中的函数曲线与参数滑块" src="data:image/jpeg;base64,${photo.toString('base64')}">
  <div class="deck-shape" data-object-type="shape" data-object-name="定位圆" data-object-id="picture-dot" data-shape="ellipse" data-layout="free" style="left:885px;top:465px;width:96px;height:96px;background:#bf432c;opacity:.74"></div>
  <div class="deck-shape" data-object-type="shape" data-object-name="指向箭头" data-object-id="picture-arrow" data-shape="arrow" data-layout="free" style="left:928px;top:489px;width:114px;height:46px;rotate:180deg;background:#bf432c"></div>
  <div class="deck-shape" data-object-type="shape" data-object-name="短线" data-object-id="picture-line" data-shape="line" data-layout="free" style="left:1084px;top:383px;width:72px;height:5px;background:#bf432c"></div>
  <div class="deck-text" data-object-type="text" data-object-id="picture-caption" data-object-name="图注" data-layout="free" style="left:1084px;top:416px;width:408px;height:232px;font-size:34px;line-height:1.55">截图记录一个时刻。<br>想看参数改变后的曲线，<br>请打开 <strong style="color:#bf432c">HTML</strong> 交互版。</div>
  ${footer('图片来源 · 项目自带曲线演示截图',3)}
  <aside class="speaker-note"><p>移动箭头或定位圆，观察截图本身没有变化。对象前后顺序和透明度决定了叠放效果。</p><p data-cue="过渡">下一页在 HTML 里运行一个真实的模拟。</p></aside>
</section>`;
  const simulation=sample('spring').replace('07 / 10','04 / 04');
  const file=template.slice(0,start)+
    '<!-- DECK CONTENT START -->\n'+[cover,evidence,picture,simulation].join('\n')+'\n'+template.slice(end);
  await fs.mkdir(path.dirname(path.resolve(output)),{recursive:true});
  // Keep the browser tab, cover metadata and rename dialog in sync.
  await fs.writeFile(output,file.replaceAll('把想法讲清楚','一份文稿，两种用法'),{flag:'wx'});
}
if (process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  makeHybridExample(process.argv[2]).then(()=>console.log(path.resolve(process.argv[2]))).catch(err=>{console.error(err.message);process.exitCode=1;});
}
