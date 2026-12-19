const { Document, Paragraph, TextRun, Table, TableRow, TableCell, Packer, Footer,
  PageNumber, PageOrientation, TableLayoutType, WidthType, BorderStyle } = require('docx');

module.exports = ({kind,title,fields,rows}) => {
  const landscape = kind === 'analytics';
  const labels = Object.values(fields);
  const text = (value, style = {}) => new TextRun({
    font:'Calibri', size:20, color:'213449', ...style,
    text: typeof value === 'number' ? value.toLocaleString('ru-RU') : String(value)
  });
  const line = (children, after = 0) => new Paragraph({children, spacing:{after}});
  const children = [
    line([text('АККРЕДИТАЦИОННО-СИМУЛЯЦИОННЫЙ ЦЕНТР',{bold:true,color:'B42320',size:18})],90),
    line([text(title,{size:36,bold:true})],60),
    line([text('Дата формирования  ' + new Date().toLocaleDateString('ru-RU') + '      •      Записей  ' + rows.length,{color:'546577'})],220)
  ];
  const border = {style:BorderStyle.SINGLE,size:4,color:'DFE5EB'};
  function table(widths, data) {
    return new Table({
      layout:TableLayoutType.FIXED, columnWidths:widths,
      width:{size:widths.reduce((a,b)=>a+b),type:WidthType.DXA},
      borders:{top:border,bottom:border,left:border,right:border,insideHorizontal:border,insideVertical:border},
      margins:{top:80,bottom:80,left:100,right:100},
      rows:data.map((values,i)=>new TableRow({
        tableHeader:i===0, cantSplit:landscape,
        children:values.map((value,j)=>{
          const header=i===0;
          const style={size:landscape?18:20,bold:header||j===(landscape?1:0),color:header?'FFFFFF':'213449'};
          return new TableCell({
            width:{size:widths[j],type:WidthType.DXA},
            shading:{fill:header?'293D52':i%2?'FFFFFF':'F2F5F8'},
            children:(typeof value==='string'?value.split('\n'):[value]).map(v=>line([text(v,style)]))
          });
        })
      }))
    });
  }
  if (landscape) {
    children.push(table([820,3450,2350,2220,1460,1570,1400,1150],[labels,...rows]));
  } else {
    rows.forEach(row=>{
      children.push(new Paragraph({keepNext:true,spacing:{before:220,after:110},
        children:[text('№ '+row[0]+'    ',{color:'B42320',bold:true}),text(row[1],{size:25,bold:true})]}));
      children.push(table([2800,6900],[['Показатель','Значение'],
        ...labels.flatMap((label,i)=>i>1 && row[i]!=='—'?[[label,row[i]]]:[])]));
    });
  }
  const footer = new Footer({children:[line([text(title+'     •     Стр. ',{size:17,color:'637183'}),
    new TextRun({children:[PageNumber.CURRENT,' / ',PageNumber.TOTAL_PAGES],size:17})])]});
  return Packer.toBuffer(new Document({sections:[{children,footers:{default:footer},
    properties:{page:{size:{orientation:landscape?PageOrientation.LANDSCAPE:PageOrientation.PORTRAIT},
      margin:{left:1000,right:1000,top:920,bottom:1050,footer:500}}}}]}));
};
