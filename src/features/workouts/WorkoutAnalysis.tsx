import { useState } from 'react';
import { analyzeWorkouts, recentWorkoutRange } from './workout-analysis';
import type { WorkoutSession } from './workout-session';
import {completedSetUnit} from './workout-units';

const number=(value:number)=>value.toLocaleString('pt-BR',{maximumFractionDigits:1});
export function WorkoutAnalysis({sessions}:{sessions:WorkoutSession[]}) {
  const [range,setRange]=useState(()=>recentWorkoutRange(30));
  const [metric,setMetric]=useState<'sets'|'workouts'>('sets');
  const invalid=!range.start||!range.end||range.start>range.end;
  const data=analyzeWorkouts(sessions,range.start,range.end);
  const loadTrends=(()=>{
    const grouped=new Map<string,{name:string;date:string;max:number;reps:number}[]>();
    for(const session of sessions.filter(item=>item.finishedAt).slice().sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt))){
      const perSession=new Map<string,{max:number;reps:number}>();
      for(const set of session.sets){if(set.kind==='warmup')continue;const exercise=session.exercises[set.exerciseIndex];if(!exercise)continue;const row=perSession.get(exercise.name)||{max:0,reps:0};row.max=Math.max(row.max,set.loadKg);if(completedSetUnit(exercise.reps)==='reps')row.reps=Math.max(row.reps,set.value);perSession.set(exercise.name,row);}
      for(const [name,row] of perSession){const list=grouped.get(name)||[];list.push({name,date:session.startedAt,max:row.max,reps:row.reps});grouped.set(name,list);}
    }
    return [...grouped.values()].filter(items=>items.length>1).map(items=>({name:items[0].name,current:items[0],previous:items[1],change:items[0].max-items[1].max})).slice(0,8);
  })();
  const maximum=Math.max(1,...data.regions.map(region=>region[metric]));
  return <section className="panel workout-analysis" aria-labelledby="workout-analysis-title">
    <h3 id="workout-analysis-title">Evolução e análises</h3>
    <div className="workout-analysis-period"><button className="capture" onClick={()=>setRange(recentWorkoutRange(7))}>Últimos 7 dias</button><button className="capture" onClick={()=>setRange(recentWorkoutRange(30))}>Últimos 30 dias</button><label>De<input type="date" value={range.start} onChange={event=>setRange(current=>({...current,start:event.target.value}))}/></label><label>Até<input type="date" value={range.end} onChange={event=>setRange(current=>({...current,end:event.target.value}))}/></label></div>
    {invalid?<p className="workout-error" role="alert">Escolha um período válido, com início anterior ou igual ao fim.</p>:<>
      <dl className="workout-analysis-totals"><div><dt>Treinos com registros</dt><dd>{data.workouts}</dd></div><div><dt>Séries de trabalho</dt><dd>{data.workSets}</dd></div><div><dt>Séries de aquecimento</dt><dd>{data.warmupSets}</dd></div><div><dt>Volume de trabalho</dt><dd>{number(data.volumeKg)} <small>kg × rep</small></dd></div><div><dt>Repetições de trabalho</dt><dd>{number(data.reps)}</dd></div><div><dt>Tempo em séries de trabalho</dt><dd>{number(data.seconds)} <small>s</small></dd></div><div><dt>Esforço médio informado</dt><dd>{data.averageEffort===null?'—':`${number(data.averageEffort)}/10`}</dd></div></dl>
      {!data.workouts?<p>Nenhum treino encerrado com séries neste período. Conclua um treino ou escolha outras datas.</p>:<>
        <label className="workout-analysis-metric">Comparar regiões por<select value={metric} onChange={event=>setMetric(event.target.value as typeof metric)}><option value="sets">Séries de trabalho</option><option value="workouts">Frequência de treinos</option></select></label>
        <div className="workout-region-bars">{data.regions.map(region=><div key={region.value}><span>{region.label}</span><meter min={0} max={maximum} value={region[metric]} aria-label={`${region.label}: ${region[metric]} ${metric==='sets'?'séries':'treinos'}`}/><strong>{region[metric]}</strong></div>)}</div>
        {loadTrends.length>0&&<section className="workout-load-trends" aria-label="Comparação das cargas com a sessão anterior"><h4>Comparado com a sessão anterior</h4><p>Referência baseada nos seus registros; aumente a carga apenas se a execução e o esforço estiverem confortáveis.</p><div>{loadTrends.map(item=><article key={item.name}><span><b>{item.name}</b><small>{new Date(item.previous.date).toLocaleDateString('pt-BR')} → {new Date(item.current.date).toLocaleDateString('pt-BR')}</small></span><strong>{number(item.current.max)} kg{item.change!==0&&<small className={item.change>0?'is-up':'is-down'}>{item.change>0?'+':''}{number(item.change)} kg</small>}</strong></article>)}</div></section>}
        <details><summary>Detalhes por exercício</summary><div className="workout-exercise-analysis">{data.exercises.map(exercise=><article key={exercise.name}><h4>{exercise.name}</h4><p>{exercise.sets} séries{exercise.reps>0?` · ${exercise.reps} repetições`:''}{exercise.seconds>0?` · ${number(exercise.seconds)} s sustentados`:''}</p><p>Maior carga registrada: {number(exercise.maxLoadKg)} kg{exercise.volumeKg>0&&<><br/>Volume: {number(exercise.volumeKg)} kg × rep</>}</p></article>)}</div></details>
      </>}
      <p className="workout-analysis-note">Datas de São Paulo e séries de treinos encerrados. Aquecimento fica separado. Volume = carga registrada × repetições; séries por tempo não entram nesse cálculo. Cada série conta apenas para a região definida na ficha. Participação secundária e mapa corporal ainda não estão incluídos. Estes números mostram o treino registrado, não crescimento ou recuperação muscular.</p>
    </>}
  </section>;
}
