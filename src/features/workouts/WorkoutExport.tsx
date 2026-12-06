import { useState } from 'react';
import type { TrainingPlan } from './workout-plan';

const cell=(value:unknown)=>{const raw=String(value??'');const safe=typeof value==='string'&&/^[=+\-@\t\r]/.test(raw)?`'${raw}`:raw;return `"${safe.replace(/"/g,'""')}"`;};
export function WorkoutExport({plan}:{plan:TrainingPlan}){
  const [feedback,setFeedback]=useState('');
  function download(content:string,name:string,type:string){try{const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setFeedback(`Arquivo ${name} preparado para download.`);}catch{setFeedback('Não foi possível exportar o arquivo. Tente novamente.');}}
  function csv(){
    const rows:unknown[][]=[['Data','Tipo','Exercício/modalidade','Série','Quantidade','Unidade','Carga kg','Duração min','Distância km','Tipo de série','Esforço','RIR','Peso kg','Cintura cm','Peito cm','Quadril cm','Braço cm','Coxa cm']];
    for(const session of plan.sessions||[])for(const set of session.sets)rows.push([set.completedAt,'Musculação',session.exercises[set.exerciseIndex]?.name,set.setIndex+1,set.value,set.unit,set.loadKg,'','',set.kind||'work',set.effort,set.rir,'','','','','','']);
    for(const item of plan.cardio||[])rows.push([item.date,'Cardio',item.mode,'','','','',item.minutes,item.distanceKm,item.intensity,'','','','','','','','']);
    for(const measure of plan.measures||[])rows.push([measure.date,'Medida corporal','Registro corporal','','','','','','','','','',measure.weightKg,measure.waistCm,measure.chestCm,measure.hipsCm,measure.armCm,measure.thighCm]);
    download('\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n'),'tuudo-treinos-cardio.csv','text/csv;charset=utf-8');
  }
  return <section className="panel workout-targets"><h3>Exportar fichas e evolução</h3><p>Baixe uma cópia das suas fichas, séries, cardio, metas, medidas e fotos. Guarde o arquivo em um local seguro.</p><div className="workout-editor-actions"><button className="capture" onClick={()=>download(JSON.stringify({format:'tuudo.training.export',version:1,exportedAt:new Date().toISOString(),plan},null,2),'tuudo-treinos-completo.json','application/json')}>Exportar cópia completa</button><button className="capture" onClick={csv}>Exportar séries, cardio e medidas em CSV</button></div>{feedback&&<p role={feedback.startsWith('Não')?'alert':'status'}>{feedback}</p>}</section>;
}
