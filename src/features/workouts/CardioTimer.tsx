import {useEffect,useRef,useState} from 'react';

type Timer={started:number;elapsed:number;paused:boolean;work:number;rest:number;alertEveryMinutes:0|5|10;lastAlertBucket:number};
function readTimer(key:string):Timer|null{
  try{
    const value=JSON.parse(localStorage.getItem(key)||'null');
    if(!value||!Number.isFinite(value.started)||value.started<=0||!Number.isFinite(value.elapsed)||value.elapsed<0||typeof value.paused!=='boolean'||!Number.isFinite(value.work)||value.work<=0||!Number.isFinite(value.rest)||value.rest<0)return null;
    return {...value,alertEveryMinutes:value.alertEveryMinutes===5||value.alertEveryMinutes===10?value.alertEveryMinutes:0,lastAlertBucket:Number.isInteger(value.lastAlertBucket)&&value.lastAlertBucket>=0?value.lastAlertBucket:0};
  }catch{return null;}
}

export function CardioTimer({scope,onComplete}:{scope:string;onComplete:(minutes:number)=>void}){
  const key=`tuudo.cardio.timer.${scope}`;
  const [timer,setTimer]=useState<Timer|null>(()=>readTimer(key));
  const [now,setNow]=useState(()=>Date.now()),[work,setWork]=useState(60),[rest,setRest]=useState(30),[interval,setIntervalMode]=useState(false);
  const [alertEvery,setAlertEvery]=useState<0|5|10>(0),[expanded,setExpanded]=useState(Boolean(timer)),[soundReady,setSoundReady]=useState(false),[error,setError]=useState('');
  const audio=useRef<AudioContext|null>(null);
  const playBeep=useRef<()=>boolean>(()=>false);
  const lastAlertBucket=useRef(timer?.lastAlertBucket||0);
  useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),500);return()=>window.clearInterval(id);},[]);
  useEffect(()=>{playBeep.current=()=>{
    const context=audio.current;
    if(!context||context.state!=='running')return false;
    const oscillator=context.createOscillator(),gain=context.createGain(),start=context.currentTime;
    oscillator.type='sine';oscillator.frequency.value=880;gain.gain.setValueAtTime(0.0001,start);gain.gain.exponentialRampToValueAtTime(0.12,start+0.025);gain.gain.exponentialRampToValueAtTime(0.0001,start+0.3);oscillator.connect(gain);gain.connect(context.destination);oscillator.start(start);oscillator.stop(start+0.31);
    return true;
  };},[]);
  useEffect(()=>()=>{void audio.current?.close();audio.current=null;},[]);
  function store(next:Timer|null){try{if(next)localStorage.setItem(key,JSON.stringify(next));else localStorage.removeItem(key);lastAlertBucket.current=next?.lastAlertBucket||0;setTimer(next);setNow(Date.now());setError('');}catch{setError('Não foi possível guardar o cronômetro neste aparelho.');}}
  async function enableSound(test=false){
    try{
      if(typeof window.AudioContext!=='function')throw new Error('O navegador não oferece som para o cronômetro.');
      if(!audio.current)audio.current=new AudioContext();
      if(audio.current.state==='suspended')await audio.current.resume();
      setSoundReady(audio.current.state==='running');
      if(test)playBeep.current();
    }catch{setError('Não foi possível ativar o som neste aparelho. Confira o volume e tente novamente.');}
  }
  const elapsed=timer?timer.elapsed+(timer.paused?0:Math.max(0,now-timer.started)):0;
  const seconds=Math.floor(elapsed/1000);
  const position=timer&&timer.rest>0?seconds%(timer.work+timer.rest):0;
  useEffect(()=>{
    if(!timer||timer.paused||!timer.alertEveryMinutes)return;
    const bucket=Math.floor(elapsed/(timer.alertEveryMinutes*60_000));
    if(bucket<=Math.max(timer.lastAlertBucket,lastAlertBucket.current))return;
    const next={...timer,lastAlertBucket:bucket};
    lastAlertBucket.current=bucket;
    try{localStorage.setItem(key,JSON.stringify(next));}catch{}
    const notify=()=>{
      if(!('Notification'in window)||Notification.permission!=='granted'||!('serviceWorker'in navigator))return;
      void navigator.serviceWorker.ready.then(registration=>registration.showNotification('Cardio em andamento',{body:`Você completou ${bucket*timer.alertEveryMinutes} minutos. Continue no seu ritmo.`,tag:`tuudo-cardio-${scope}`,icon:'/icon-192.png',badge:'/icon-192.png'})).catch(()=>{});
    };
    if(document.visibilityState==='visible'){if(!playBeep.current())notify();}
    else notify();
  },[elapsed,key,scope,timer]);
  function start(){
    const next:Timer={started:Date.now(),elapsed:0,paused:false,work:interval?work:60,rest:interval?rest:0,alertEveryMinutes:alertEvery,lastAlertBucket:0};
    store(next);setExpanded(true);
    if(alertEvery)void enableSound();
  }
  const phase=timer?.rest?position<timer.work?'Esforço':'Recuperação':'Cardio contínuo';
  return <section className={`cardio-timer${timer&&expanded?' cardio-timer-expanded':''}`} aria-label="Cronômetro de cardio">
    <header className="cardio-timer-heading"><div><h4>Cronômetro</h4>{!timer&&<small>Marque o tempo e salve a duração direto no registro.</small>}</div>{timer&&<button type="button" className="capture" onClick={()=>setExpanded(value=>!value)}>{expanded?'Minimizar cronômetro':'Ampliar cronômetro'}</button>}</header>
    {!timer?<>
      <details className="cardio-timer-settings"><summary>Configurar intervalos e avisos (opcional)</summary><div>
        <label className="cardio-timer-option"><input type="checkbox" checked={interval} onChange={event=>setIntervalMode(event.target.checked)}/>Treino intervalado</label>
        {interval&&<div className="workout-analysis-period"><label>Esforço (segundos)<input type="number" min={5} max={3600} value={work} onChange={event=>setWork(Number(event.target.value))}/></label><label>Recuperação (segundos)<input type="number" min={5} max={3600} value={rest} onChange={event=>setRest(Number(event.target.value))}/></label></div>}
        <label className="cardio-timer-alert">Aviso sonoro<select value={alertEvery} onChange={event=>setAlertEvery(Number(event.target.value) as 0|5|10)}><option value={0}>Sem aviso</option><option value={5}>A cada 5 minutos</option><option value={10}>A cada 10 minutos</option></select></label>
        {alertEvery>0&&<p>Um bipe curto toca com o app aberto. Em segundo plano, o aviso depende da permissão de notificações.</p>}
      </div></details>
      <button type="button" className="primary cardio-timer-start" disabled={interval&&(!Number.isInteger(work)||work<5||work>3600||!Number.isInteger(rest)||rest<5||rest>3600)} onClick={start}>Iniciar cronômetro</button>
    </>:<div className="cardio-timer-active">
      <strong role="timer" aria-label="Tempo de cardio">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong>
      <p className="cardio-timer-phase">{timer.paused?'Pausado':phase}{timer.rest>0&&!timer.paused?` · rodada ${Math.floor(seconds/(timer.work+timer.rest))+1}`:''}</p>
      {timer.alertEveryMinutes>0&&<p className="cardio-timer-reminder">{timer.paused?'Alertas pausados':`Bipe a cada ${timer.alertEveryMinutes} min`}</p>}
      {timer.alertEveryMinutes>0&&!soundReady&&<button type="button" className="capture" onClick={()=>void enableSound(true)}>Ativar som neste aparelho</button>}
      <div className="workout-editor-actions cardio-timer-controls"><button type="button" className="capture cardio-timer-pause" onClick={()=>store({...timer,paused:!timer.paused,elapsed,started:Date.now()})}>{timer.paused?'Retomar cardio':'Pausar cardio'}</button><button type="button" className="primary cardio-timer-finish" disabled={seconds<6} onClick={()=>{onComplete(Math.max(0.1,Math.round(elapsed/6000)/10));store(null);}}>Usar duração no registro</button><button type="button" className="capture cardio-timer-reset" onClick={()=>store(null)}>Zerar cronômetro</button></div>
      <p>O tempo fica salvo neste aparelho. Se o app estiver em segundo plano, os avisos dependem das notificações do sistema.</p>
    </div>}
    {error&&<p role="alert" className="workout-error">{error}</p>}
  </section>;
}
