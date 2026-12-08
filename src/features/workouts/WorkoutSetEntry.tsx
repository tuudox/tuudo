import { useState, type FormEvent,type ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { CompletedSet } from './workout-session';

type Draft = { value:string; unit:string; load:string; kind:string; effort:string; rir:string };
function readDraft(key:string, previous:CompletedSet|undefined, timed:boolean):Draft {
  const fallback={value:previous?.value?String(previous.value):'',unit:previous?.unit||(timed?'seconds':'reps'),load:previous?.loadKg?String(previous.loadKg):'',kind:previous?.kind||'work',effort:previous?.effort===undefined?'':String(previous.effort),rir:previous?.rir===undefined?'':String(previous.rir)};
  try { const raw=JSON.parse(localStorage.getItem(key)||'null');const fields=['value','unit','load','kind','effort'];if(!raw||!fields.every(field=>typeof raw[field]==='string'&&raw[field].length<=30))return fallback;return {...fallback,value:raw.value,unit:raw.unit,load:raw.load==='0'?'':raw.load,kind:raw.kind,effort:raw.effort,rir:typeof raw.rir==='string'&&raw.rir.length<=30?raw.rir:fallback.rir}; } catch { return fallback; }
}

export function WorkoutSetEntry({storageKey,previous,timed,index,disabled,onComplete,tools,compact=false,formRef,hideSubmit=false,visibleLabels=false}:{storageKey:string;previous?:CompletedSet;timed:boolean;index:number;disabled:boolean;onComplete:(event:FormEvent<HTMLFormElement>)=>Promise<boolean>;tools?:ReactNode;compact?:boolean;formRef?:(node:HTMLFormElement|null)=>void;hideSubmit?:boolean;visibleLabels?:boolean}) {
  const [draft,setDraft]=useState(()=>readDraft(storageKey,previous,timed));
  const [error,setError]=useState('');
  const repetitions=Number(draft.value),load=draft.load===''?0:Number(draft.load.replace(',','.')),rir=Number(draft.rir),effort=Number(draft.effort);
  const canComplete=!disabled&&draft.value!==''&&Number.isInteger(repetitions)&&repetitions>=1&&repetitions<=36000&&Number.isFinite(load)&&load>=0&&load<=2000&&(draft.rir===''||(Number.isInteger(rir)&&rir>=0&&rir<=10))&&(compact||draft.effort===''||(Number.isInteger(effort)&&effort>=1&&effort<=10));
  function change(field:keyof Draft,value:string) {
    const next={...draft,[field]:value};setDraft(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));setError('');}catch{setError('Não foi possível guardar o rascunho neste dispositivo. Conclua a série para salvar o registro.');}
  }
  return <form ref={formRef} className={`workout-set-form${compact?' workout-set-form-compact':''}`} onSubmit={async event=>{const saved=await onComplete(event);if(saved){try{localStorage.removeItem(storageKey);}catch{/* O registro concluído tem prioridade sobre o rascunho. */}}}}><fieldset disabled={disabled}><legend className={compact?'workout-set-visually-hidden':''}>Série {index+1}</legend>{tools}
    {compact?<>
      {previous&&previous.value>0&&<p className="workout-set-visually-hidden">Referência anterior: {previous.value} {timed?'s':'rep'} · {previous.loadKg.toLocaleString('pt-BR')} kg</p>}
      <label><span className={visibleLabels?'workout-set-visible-label':'workout-set-visually-hidden'}>{timed?'Tempo · s':'Repetições'}</span><input aria-label={`Quantidade · ${timed?'segundos':'repetições'} da série ${index+1}`} name="value" required type="number" inputMode="numeric" min={1} max={36000} step={1} value={draft.value} onChange={event=>change('value',event.target.value)}/></label>
      <label><span className={visibleLabels?'workout-set-visible-label':'workout-set-visually-hidden'}>Carga · kg</span><input aria-label={`Carga (kg) série ${index+1}`} name="load" type="text" inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" placeholder="0" value={draft.load} onChange={event=>change('load',event.target.value)}/></label>
      <label className="workout-set-rir"><span className={visibleLabels?'workout-set-visible-label':'workout-set-visually-hidden'}>RIR</span><input aria-label={`RIR (repetições em reserva) série ${index+1}`} title="Quantas repetições você ainda conseguiria fazer antes de falhar" name="rir" type="number" inputMode="numeric" min={0} max={10} step={1} placeholder="—" value={draft.rir} onChange={event=>change('rir',event.target.value)}/></label>
      <details className="workout-set-options"><summary>Unidade, aquecimento e esforço</summary><div>
        <label>Unidade<select name="unit" disabled={timed} value={timed?'seconds':draft.unit} onChange={event=>change('unit',event.target.value)}><option value="reps">Repetições</option><option value="seconds">Segundos</option></select></label>
        <label>Tipo de série<select name="kind" value={draft.kind} onChange={event=>change('kind',event.target.value)}><option value="work">Trabalho</option><option value="warmup">Aquecimento</option></select></label>
        <label>Esforço (opcional, 1–10)<input name="effort" type="number" min={1} max={10} step={1} value={draft.effort} onChange={event=>change('effort',event.target.value)}/></label>
      </div></details>
      {!hideSubmit&&<button className="workout-player-set-check" type="submit" disabled={!canComplete} aria-label={`Concluir série ${index+1}`}><Check size={16}/></button>}
    </>:<>
    {previous&&previous.value>0&&<p className="workout-previous-set">Referência anterior: {previous.value} {timed?'s':'rep'} · {previous.loadKg.toLocaleString('pt-BR')} kg</p>}
    <label>{timed?'Tempo (segundos)':'Repetições'}<input name="value" required type="number" inputMode="numeric" min={1} max={36000} step={1} value={draft.value} onChange={event=>change('value',event.target.value)}/></label>
    <label>Carga (kg)<small>Opcional · deixe vazio para peso corporal</small><input name="load" type="text" inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" placeholder="0" value={draft.load} onChange={event=>change('load',event.target.value)}/></label>
    <details className="workout-set-options"><summary>Unidade, aquecimento e esforço</summary><div>
    <label>Unidade<select name="unit" disabled={timed} value={timed?'seconds':draft.unit} onChange={event=>change('unit',event.target.value)}><option value="reps">Repetições</option><option value="seconds">Segundos</option></select></label>
    <label>Tipo de série<select name="kind" value={draft.kind} onChange={event=>change('kind',event.target.value)}><option value="work">Trabalho</option><option value="warmup">Aquecimento</option></select></label>
    <label>Esforço (opcional, 1–10)<input name="effort" type="number" min={1} max={10} step={1} value={draft.effort} onChange={event=>change('effort',event.target.value)}/></label>
    <label>RIR (opcional, 0–10)<input name="rir" type="number" min={0} max={10} step={1} value={draft.rir} onChange={event=>change('rir',event.target.value)}/></label>
    </div></details>
    <button className="primary" type="submit">Concluir série {index+1}</button>
    </>}</fieldset>{error&&<p role="alert" className="workout-error">{error}</p>}</form>;
}
