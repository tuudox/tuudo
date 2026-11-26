import { secondaryExerciseRegions } from './exercise-library';
import { useWorkoutClock } from './use-workout-clock';
import { useState } from 'react';
import { analyzeWorkouts,recentWorkoutRange } from './workout-analysis';
import { focusLabel,workoutFocusAreas,type WorkoutFocus } from './workout-plan';
import type { WorkoutSession } from './workout-session';
import { BodyMap } from './BodyMap';

export function WorkoutBodyPanel({sessions}:{sessions:WorkoutSession[]}){
  const now=useWorkoutClock();
  const [range,setRange]=useState(()=>recentWorkoutRange(30));
  const [metric,setMetric]=useState<'sets'|'workouts'>('sets');
  const [selected,setSelected]=useState<WorkoutFocus>('chest');
  const [secondary,setSecondary]=useState(false),[recoveryHours,setRecoveryHours]=useState(48);
  const invalid=!range.start||!range.end||range.start>range.end;
  const data=analyzeWorkouts(sessions,range.start,range.end,secondary);
  const values=Object.fromEntries(data.regions.map(region=>[region.value,region[metric]]));
  const latest=sessions.filter(session=>session.finishedAt).flatMap(session=>session.sets.filter(set=>set.kind!=='warmup'&&(session.exercises[set.exerciseIndex]?.focus===selected||secondary&&secondaryExerciseRegions(session.exercises[set.exerciseIndex]?.name||'').includes(selected))).map(set=>Date.parse(set.completedAt))).sort((a,b)=>b-a)[0];
  const lastSession=sessions.filter(session=>session.finishedAt&&session.sets.some(set=>set.kind!=='warmup'&&(session.exercises[set.exerciseIndex]?.focus===selected||secondary&&secondaryExerciseRegions(session.exercises[set.exerciseIndex]?.name||'').includes(selected)))).slice().sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt))[0];
  const region=data.regions.find(item=>item.value===selected)!;
  return <section className="panel workout-analysis"><h3>Mapa corporal e recuperação</h3><label className="workout-body-secondary">
    <span>Incluir músculos secundários</span>
    <span className="workout-body-secondary-state" aria-hidden="true">{secondary ? 'Sim' : 'Não'}</span>
    <span className="wm-switch">
      <input type="checkbox" role="switch" checked={secondary} onChange={event=>setSecondary(event.target.checked)}/>
      <span aria-hidden="true"/>
    </span>
  </label><div className="workout-analysis-period"><label>Início do mapa<input type="date" value={range.start} onChange={event=>setRange(current=>({...current,start:event.target.value}))}/></label><label>Fim do mapa<input type="date" value={range.end} onChange={event=>setRange(current=>({...current,end:event.target.value}))}/></label><label>Intensidade da cor<select value={metric} onChange={event=>setMetric(event.target.value as typeof metric)}><option value="sets">Séries de trabalho</option><option value="workouts">Frequência de treinos</option></select></label></div>{invalid?<p role="alert">Escolha um período válido.</p>:<><div className="workout-body-pair"><figure><BodyMap values={values} selected={selected} onSelect={setSelected}/><figcaption>Frente</figcaption></figure><figure><BodyMap values={values} selected={selected} onSelect={setSelected} back/><figcaption>Costas</figcaption></figure></div><label>Região para detalhes<select value={selected} onChange={event=>setSelected(event.target.value as WorkoutFocus)}>{workoutFocusAreas.map(area=><option key={area.value} value={area.value}>{area.label}</option>)}</select></label><h4>{focusLabel(selected)}</h4><p>{region.sets} séries · {region.workouts} treinos · {region.volumeKg.toLocaleString('pt-BR')} kg × rep no período.</p><p>{latest?`Último trabalho registrado há ${Math.max(0,Math.floor((now-latest)/3600000))} horas.`:'Sem trabalho registrado nesta região.'}</p>{lastSession&&(lastSession.fatigue!==undefined||lastSession.soreness!==undefined)&&<p>Último treino: cansaço {lastSession.fatigue??'não informado'}/10 · dor muscular {lastSession.soreness??'não informada'}/10. {(lastSession.soreness??0)>0?'Há relato de dor; não use apenas o tempo decorrido para decidir o próximo treino.':''}</p>}<label>Intervalo de referência para planejamento (horas)<input type="number" min={24} max={168} value={recoveryHours} onChange={event=>setRecoveryHours(Number(event.target.value))}/></label>{latest&&Number.isFinite(recoveryHours)&&recoveryHours>=24&&recoveryHours<=168&&<p>{now<latest+recoveryHours*3600000?`Faltam aproximadamente ${Math.ceil((latest+recoveryHours*3600000-now)/3600000)} horas para completar a referência de ${recoveryHours} h.`:`A referência de ${recoveryHours} h foi completada. Isso não confirma recuperação individual.`}</p>}<p>Referência inicial de 48 h para planejamento geral; ajuste com seu profissional. Dor ou cansaço persistentes exigem revisão do treino. <a href="https://www.acsm.org/docs/default-source/files-for-resource-library/a-road-map-to-effective-muscle-recovery.pdf" target="_blank" rel="noreferrer">Fonte: ACSM, recuperação muscular</a>.</p><p>Mapa anatômico ilustrativo das regiões musculares principais da ficha. A cor representa treino acumulado, não recuperação ou crescimento muscular. Participação secundária só está disponível para os exercícios identificados na biblioteca; ela soma participações nas regiões, sem duplicar o volume. Cansaço e dor muscular ficam registrados no histórico do treino.</p></>}</section>;
}
