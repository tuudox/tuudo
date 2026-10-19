import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Bell, Check, ChevronRight, CircleHelp, Clock3, Dumbbell, Flame, House, Info, UserRound, X } from 'lucide-react';
import './workout-mockup.css';

type Tab = 'home' | 'workout' | 'progress' | 'profile';
const labels:Record<Tab,string>={home:'Início',workout:'Treinar',progress:'Evolução',profile:'Perfil'};
const exercises=[
  {name:'Supino Reto com Barra',sets:4,reps:'8 a 10',rows:[['70','10'],['70','10'],['65','10']]},
  {name:'Supino Inclinado com Halteres',sets:3,reps:'10 a 12',rows:[['24','12'],['24','11'],['22','10']]},
];

export function WorkoutMockup(){
  const navigate=useNavigate();
  const [tab,setTab]=useState<Tab>('home');
  const [checks,setChecks]=useState<Record<string,boolean>>({'0-0':true,'0-1':true});
  const [toast,setToast]=useState('');
  const [elapsed,setElapsed]=useState(24*60+15);
  useEffect(()=>{document.body.classList.add('workout-mockup-route');return()=>document.body.classList.remove('workout-mockup-route');},[]);
  useEffect(()=>{if(tab!=='workout')return;const timer=window.setInterval(()=>setElapsed(value=>value+1),1000);return()=>window.clearInterval(timer);},[tab]);
  useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(''),2300);return()=>window.clearTimeout(timer);},[toast]);
  const time=`${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
  const toggle=(key:string)=>{setChecks(value=>({...value,[key]:!value[key]}));setToast(checks[key]?'Série desmarcada':'Série concluída! Excelente!');};
  const start=()=>{setTab('workout');setToast('Treino iniciado');};
  return <div className="workout-mockup">
    <div className="wm-status"><span>9:41</span><span className="wm-notch"/><span className="wm-system"><i/>◔ ▰</span></div>
    <main className="wm-scroll" key={tab}>
      {tab==='home'&&<div className="wm-page wm-stack">
        <header className="wm-user"><div className="wm-avatar">RN</div><div><small>Bom treino,</small><strong>Rodrigo Nunes</strong></div><button aria-label="Notificações" onClick={()=>setToast('Você está em dia com seus treinos.')}><Bell size={17}/></button></header>
        <section className="wm-streak"><div className="wm-streak-row"><div><span className="wm-pill">Sequência ativa</span><h1>4 Semanas</h1></div><div className="wm-week-goal"><small>Meta semanal</small><b>4/5 Dias</b></div></div><div className="wm-progress"><i/></div></section>
        <section className="wm-quick-stats"><article><span className="wm-icon wm-accent"><Flame size={20}/></span><div><small>Gasto Calorias</small><b>480 kcal</b></div></article><article><span className="wm-icon wm-cyan"><Clock3 size={20}/></span><div><small>Tempo Médio</small><b>58 min</b></div></article></section>
        <section><div className="wm-section-heading"><h2>Treino de Hoje</h2><button onClick={()=>setTab('workout')}>Ver todos</button></div><button className="wm-today" onClick={start}><div className="wm-today-main"><span className="wm-bolt"><Activity size={22}/></span><div><small>Hipertrofia · Nível Intermediário</small><strong>Treino A: Peito e Tríceps</strong></div><ChevronRight size={18}/></div><div className="wm-today-meta"><span><Dumbbell size={13}/> 6 Exercícios</span><span><Clock3 size={13}/> ~45 min</span><em>Pronto p/ iniciar</em></div></button></section>
        <section><h2 className="wm-section-title">Recuperação Muscular</h2><div className="wm-recovery"><div><b>Pronto para treinar superior</b><small>Pernas em descanso (78% recuperado)</small></div><div className="wm-groups"><span>Sup</span><span>Inf</span><span>Core</span></div></div></section>
      </div>}

      {tab==='workout'&&<div className="wm-page wm-stack">
        <header className="wm-workout-head"><div><small>Em andamento</small><h1>Treino A: Peito e Tríceps</h1></div><span className="wm-timer"><Activity size={16}/>{time}</span></header>
        <div className="wm-exercise-stack">{exercises.map((exercise,exerciseIndex)=><article className={`wm-exercise ${exerciseIndex?'wm-exercise-next':''}`} key={exercise.name}>
          <div className="wm-exercise-head"><span className="wm-number">{exerciseIndex+1}</span><div><h2>{exercise.name}</h2><small>{exercise.sets} Séries · {exercise.reps} reps</small></div><button aria-label={`Informações: ${exercise.name}`} onClick={()=>setToast('Exibindo dicas de execução para: Supino Reto')}><Info size={18}/></button></div>
          {exerciseIndex===0?<div className="wm-set-table"><div className="wm-set-labels"><span>Série</span><span>Anterior</span><span>Kg / Reps</span><span>Status</span></div>{exercise.rows.map((_,index)=><div className="wm-set-row" key={`${exercise.name}-${index}`}><b>{index+1}</b><span>{index===2?'65':'70'}kg x 10</span><div className="wm-input-pair"><input aria-label={`Série ${index+1}, carga`} defaultValue={index===2?'70.0':'72.5'} inputMode="decimal"/><i>x</i><input aria-label={`Série ${index+1}, repetições`} defaultValue={index===0?'10':index===1?'9':'8'} inputMode="numeric"/></div><button className={checks[`0-${index}`]?'checked':''} aria-label={`${checks[`0-${index}`]?'Desmarcar':'Concluir'} série ${index+1}`} aria-pressed={Boolean(checks[`0-${index}`])} onClick={()=>toggle(`0-${index}`)}><Check size={15}/></button></div>)}</div>:<div className="wm-next-hint">Toque para iniciar as séries deste exercício</div>}
        </article>)}</div>
        <button className="wm-finish" onClick={()=>{setTab('home');setToast('Treino finalizado com sucesso! Parabéns!');}}><Check size={19}/> Finalizar Treino</button>
      </div>}

      {tab==='progress'&&<div className="wm-page wm-stack"><div className="wm-progress-title"><h1>Evolução & Cargas</h1><span>Últimos 30 dias</span></div><section className="wm-card wm-chart-card"><div className="wm-chart-title"><div><small>Evolução de Carga</small><h2>Supino Reto (1RM Est.)</h2></div><b>+12.5 kg</b></div><div className="wm-chart">{[['Sem 1','74kg',42],['Sem 2','78kg',56],['Sem 3','82kg',70],['Hoje','86.5kg',90]].map(([week,weight,height],index)=><div className="wm-bar-col" key={week}><small>{week}</small><i style={{height:`${height}%`,opacity:.35+index*.2}}/><b>{weight}</b></div>)}</div></section><section><h2 className="wm-section-title">Recordes Pessoais (PRs)</h2><div className="wm-pr-grid"><article className="wm-card"><small>Agachamento Livre</small><strong>110 kg</strong><em>↑ +5kg em 15 dias</em></article><article className="wm-card"><small>Levantamento Terra</small><strong>130 kg</strong><em>↑ +10kg em 30 dias</em></article></div></section></div>}

      {tab==='profile'&&<div className="wm-page wm-stack"><article className="wm-card wm-profile"><div className="wm-avatar wm-avatar-large">RN</div><div><h1>Rodrigo Nunes</h1><small>rodrigo.fit@email.com</small><span>Plano PRO</span></div></article><section className="wm-settings">{[['Dados Corporais & Medidas',UserRound],['Gerenciar Meus Treinos',Dumbbell],['Lembretes & Notificações',Bell],['Privacidade & Segurança',CircleHelp]].map(([title,Icon],index)=><button key={title as string} onClick={()=>index===1?navigate('/treinos?view=legacy'):setToast(`${title} em breve`)}><Icon size={18}/><span>{title as string}</span><ChevronRight size={14}/></button>)}</section><button className="wm-signout" onClick={()=>setToast('Sessão encerrada com sucesso!')}>Sair da Conta</button></div>}
    </main>
    <nav className="wm-nav" aria-label="Navegação do treino">{([['home',House],['workout',Dumbbell],['progress',Activity],['profile',UserRound]] as const).map(([key,Icon])=><button key={key} aria-current={tab===key?'page':undefined} className={tab===key?'active':''} onClick={()=>setTab(key)}><Icon size={20}/><span>{labels[key]}</span></button>)}</nav>
    {toast&&<div className="wm-toast" role="status"><Check size={16}/>{toast}<button aria-label="Fechar aviso" onClick={()=>setToast('')}><X size={14}/></button></div>}
  </div>;
}
