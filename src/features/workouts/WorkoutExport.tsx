import type { TrainingPlan } from './workout-plan';

function download(content:string,name:string,type:string){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const cell=(value:unknown)=>{const raw=String(value??'');const safe=typeof value==='string'&&/^[=+\-@\t\r]/.test(raw)?`'${raw}`:raw;return `"${safe.replace(/"/g,'""')}"`;};
export function WorkoutExport({plan}:{plan:TrainingPlan}){
  function csv(){
    const rows:unknown[][]=[['Data','Tipo','Exercício/modalidade','Série','Quantidade','Unidade','Carga kg','Duração min','Distância km','Tipo de série','Esforço','RIR']];
    for(const session of plan.sessions||[])for(const set of session.sets)rows.push([set.completedAt,'Musculação',session.exercises[set.exerciseIndex]?.name,set.setIndex+1,set.value,set.unit,set.loadKg,'','',set.kind||'work',set.effort,set.rir]);
    for(const item of plan.cardio||[])rows.push([item.date,'Cardio',item.mode,'','','','',item.minutes,item.distanceKm,item.intensity,'','']);
    download('\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n'),'tuudo-treinos-cardio.csv','text/csv;charset=utf-8');
  }
  return <section className="panel workout-targets"><h3>Exportar fichas e evolução</h3><p>Baixe uma cópia das suas fichas, séries, cardio, metas, medidas e fotos. Guarde o arquivo em um local seguro.</p><div className="workout-editor-actions"><button className="capture" onClick={()=>download(JSON.stringify({format:'tuudo.training.export',version:1,exportedAt:new Date().toISOString(),plan},null,2),'tuudo-treinos-completo.json','application/json')}>Exportar cópia completa</button><button className="capture" onClick={csv}>Exportar séries e cardio em CSV</button></div></section>;
}
