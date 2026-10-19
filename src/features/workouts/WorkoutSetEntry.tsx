import { useState, type FormEvent } from 'react';
import type { CompletedSet } from './workout-session';

type Draft = { value:string; unit:string; load:string; kind:string; effort:string };
function readDraft(key:string, previous:CompletedSet|undefined, timed:boolean):Draft {
  const fallback={value:previous?.value?String(previous.value):'',unit:previous?.unit||(timed?'seconds':'reps'),load:String(previous?.loadKg??0),kind:'work',effort:''};
  try { const raw=JSON.parse(localStorage.getItem(key)||'null'); return raw&&Object.keys(fallback).every(field=>typeof raw[field]==='string'&&raw[field].length<=30)?raw:fallback; } catch { return fallback; }
}

export function WorkoutSetEntry({storageKey,previous,timed,index,disabled,onComplete}:{storageKey:string;previous?:CompletedSet;timed:boolean;index:number;disabled:boolean;onComplete:(event:FormEvent<HTMLFormElement>)=>Promise<boolean>}) {
  const [draft,setDraft]=useState(()=>readDraft(storageKey,previous,timed));
  const [error,setError]=useState('');
  function change(field:keyof Draft,value:string) {
    const next={...draft,[field]:value};setDraft(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));setError('');}catch{setError('Não foi possível guardar o rascunho neste dispositivo. Conclua a série para salvar o registro.');}
  }
  return <form className="workout-set-form" onSubmit={async event=>{const saved=await onComplete(event);if(saved){try{localStorage.removeItem(storageKey);}catch{/* O registro concluído tem prioridade sobre o rascunho. */}}}}><fieldset disabled={disabled}><legend>Série {index+1}</legend>
    {previous&&previous.value>0&&<p className="workout-previous-set">Referência anterior: {previous.value} {previous.unit==='seconds'?'s':'rep'} · {previous.loadKg.toLocaleString('pt-BR')} kg</p>}
    <label>Quantidade<input name="value" required type="number" min={1} max={36000} step={1} value={draft.value} onChange={event=>change('value',event.target.value)}/></label>
    <label>Carga (kg)<input name="load" required type="text" inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" value={draft.load} onChange={event=>change('load',event.target.value)}/></label>
    <details className="workout-set-options"><summary>Unidade, aquecimento e esforço</summary><div>
    <label>Unidade<select name="unit" value={draft.unit} onChange={event=>change('unit',event.target.value)}><option value="reps">Repetições</option><option value="seconds">Segundos</option></select></label>
    <label>Tipo de série<select name="kind" value={draft.kind} onChange={event=>change('kind',event.target.value)}><option value="work">Trabalho</option><option value="warmup">Aquecimento</option></select></label>
    <label>Esforço (opcional, 1–10)<input name="effort" type="number" min={1} max={10} step={1} value={draft.effort} onChange={event=>change('effort',event.target.value)}/></label>
    </div></details>
    <button className="primary" type="submit">Concluir série {index+1}</button>
  </fieldset>{error&&<p role="alert" className="workout-error">{error}</p>}</form>;
}
