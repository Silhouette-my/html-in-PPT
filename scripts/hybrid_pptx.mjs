// PptxGenJS uses inches for slide geometry and points for type. The HTML
// pipeline has always placed 100 design pixels per inch on a 16 × 9 in page.
const inch = px => px / 100;
const pt = px => Math.round(px * 72) / 100;
const xml = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function font(style, scale = 1) {
  return { fontFace:style.face, fontSize:pt(style.size*scale), charSpacing:pt(style.spacing*scale),
    color:style.color, transparency:style.transparency, bold:style.bold, italic:style.italic,
    underline:style.underline ? {style:'sng'} : false, lang:'zh-CN' };
}
function border(line) {
  return line.width ? {color:line.color,transparency:line.transparency,width:pt(line.width)} :
    {type:'none',width:0,transparency:100};
}

export function addHybridSlide(pptx, slide, page) {
  for (const [index, layer] of page.layers.entries()) {
    const position = {x:inch(layer.x),y:inch(layer.y),w:inch(layer.w),h:inch(layer.h),
      rotate:(layer.angle%360+360)%360,objectName:'HD'+(index+1)};
    switch (layer.type) {
      case 'background': case 'image': case 'raster':
        slide.addImage({...position,data:layer.data,altText:layer.id,transparency:layer.transparency||0});
        break;
      case 'text': {
        const runs=layer.lines.flatMap((line,i)=>line.map((run,j)=>({
          text:run.text,options:{...font(run),align:layer.align,breakLine:j===line.length-1&&i<layer.lines.length-1}
        })));
        const [t,r,b,l]=layer.margins;
        slide.addText(runs,{...position,...font(layer.lines[0][0]),
          margin:[l,r,b,t].map(pt),align:layer.align,valign:'top',wrap:false,
          lineSpacing:pt(layer.lineHeight),paraSpaceBefore:0,paraSpaceAfter:0,
          ...(layer.fill.transparency<100?{fill:layer.fill}:{}),
          ...(layer.border.width?{line:border(layer.border)}:{})});
        break;
      }
      case 'rect': case 'ellipse': case 'line': case 'arrow': {
        const shape = layer.type==='arrow'?'rightArrow':layer.type;
        slide.addShape(pptx.ShapeType[shape],{...position,line:border(layer.border),...(layer.fill?{fill:layer.fill}:{})});
        break;
      }
      case 'table': {
        const rows=layer.cells.map((row,i)=>row.map((text,j)=>{
          const style=layer.cellStyles[i][j];
          return {text,options:{...font(style,layer.scale),align:style.align,valign:'middle',fill:{color:style.fill},
            margin:style.margins.map(v=>inch(v*layer.scale)),
            border:{type:'solid',pt:pt(style.border.width*layer.scale),color:style.border.color}}};
        }));
        slide.addTable(rows,{...position,autoPage:false,margin:0,paraSpaceBefore:0,paraSpaceAfter:0,
          rowH:layer.rowH.map(inch),colW:layer.colW.map(inch),verbose:false});
        break;
      }
      case 'chart': {
        const {font:f}=layer;
        slide.addChart(pptx.ChartType.bar,[{name:layer.legend,labels:[...layer.labels],values:[...layer.values]}],{
          ...position,barDir:'bar',barGrouping:'clustered',barGapWidthPct:68,
          chartColors:[...layer.colors],showTitle:false,showLegend:false,showValue:true,showBorder:false,
          showCatName:false,showCatAxisTitle:false,showValAxisTitle:false,
          catAxisLineShow:false,catAxisLabelFontFace:f.face,catAxisLabelFontSize:pt(f.size),
          catAxisLabelColor:f.color,catAxisOrientation:'maxMin',catAxisMajorTickMark:'none',catAxisMinorTickMark:'none',
          valAxisMinVal:0,valAxisMaxVal:layer.max,valAxisLabelPos:'none',valAxisLineShow:false,
          valAxisMajorTickMark:'none',valAxisMinorTickMark:'none',valGridLine:{style:'none'},catAxisLabelPos:'low',
          dataLabelPosition:'outEnd',dataLabelFormatCode:'General',dataLabelColor:f.color,
          dataLabelFormatBold:false,dataLabelFormatFontFace:f.face,dataLabelFormatFontSize:pt(f.size)
        });
        break;
      }
      default: throw new Error('Unknown hybrid layer: '+layer.type);
    }
  }
}

// PptxGenJS uses its own per-table ID counter. Renumber all drawables once,
// keep true object bounds for crops and link a visible object, never a click shield.
export async function finishHybrid(zip, pages, target) {
  for (const [i,page] of pages.entries()) {
    const name='ppt/slides/slide'+(i+1)+'.xml';
    let slide=await zip.file(name).async('string');
    slide=slide.replace(/<p:cNvPr id="\d+" name="HD(\d+)"([^>]*?)\/?>/g,(raw,number,attrs)=>{
      const open='<p:cNvPr id="'+(Number(number)+1)+'" name="HD'+number+'"'+attrs+'>';
      const linked=i===0 && Number(number)===page.link+1;
      return open+(linked?'<a:hlinkClick r:id="rIdHtmlDeck" tooltip="打开交互式 HTML 演示"/>':'')+(raw.endsWith('/>')?'</p:cNvPr>':'');
    });
    slide=slide.replace(/<p:pic>[\s\S]*?<\/p:pic>/g,pic=>{
      const layer=page.layers[Number(pic.match(/name="HD(\d+)"/)[1])-1];
      if (!layer.crop) return pic;
      const [l,t,r,b]=layer.crop;
      return pic.replace('</a:blip>','</a:blip><a:srcRect l="'+l+'" t="'+t+'" r="'+r+'" b="'+b+'"/>');
    });
    zip.file(name,slide);
  }
  const name='ppt/slides/_rels/slide1.xml.rels';
  const rels=await zip.file(name).async('string');
  zip.file(name,rels.replace('</Relationships>',()=>'<Relationship Id="rIdHtmlDeck" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="'+xml(target)+'" TargetMode="External"/></Relationships>'));
}
