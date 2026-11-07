import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export async function extractStatementPdfText(file:File):Promise<string>{
  if(file.size<1)throw new Error('O PDF está vazio.');
  if(file.size>10*1024*1024)throw new Error('O PDF deve ter até 10 MB.');
  const data=new Uint8Array(await file.arrayBuffer());
  if(!new TextDecoder().decode(data.subarray(0,1024)).includes('%PDF-'))throw new Error('O arquivo selecionado não parece ser um PDF válido.');
  const pdfjs=await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
  const loadingTask=pdfjs.getDocument({data,useWorkerFetch:false});
  const document=await loadingTask.promise;
  try{
    if(document.numPages>100)throw new Error('O PDF deve ter até 100 páginas.');
    const pages:string[]=[];
    for(let pageNumber=1;pageNumber<=document.numPages;pageNumber++){
      const page=await document.getPage(pageNumber);
      const content=await page.getTextContent();
      const items=content.items.filter((item):item is typeof item & {str:string;transform:number[]}=>'str'in item&&'transform'in item&&typeof item.str==='string');
      const lines:{y:number;parts:{x:number;text:string}[]}[]=[];
      for(const item of items){
        const x=item.transform[4],y=item.transform[5];
        let line=lines.find(candidate=>Math.abs(candidate.y-y)<2.5);
        if(!line){line={y,parts:[]};lines.push(line);}
        line.parts.push({x,text:item.str});
      }
      lines.sort((a,b)=>b.y-a.y);
      pages.push(lines.map(line=>line.parts.sort((a,b)=>a.x-b.x).map(part=>part.text).join(' ').replace(/\s+/g,' ').trim()).filter(Boolean).join('\n'));
      page.cleanup();
    }
    const result=pages.join('\n');
    if(!result.trim())throw new Error('O PDF não tem texto selecionável. PDFs escaneados precisam ser convertidos para CSV ou usar reconhecimento de texto.');
    if(result.length>5_000_000)throw new Error('O texto extraído ultrapassa o limite de 5 MB.');
    return result;
  }finally{await loadingTask.destroy();}
}
