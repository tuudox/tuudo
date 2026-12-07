import {useMemo,useState,type FormEvent} from 'react';
import {Bell,CalendarDays,ChevronLeft,ChevronRight,Dumbbell,Footprints,Pencil,Plus,Trash2,X} from 'lucide-react';
import {NavLink,useNavigate} from 'react-router-dom';
import {useTrainingPlan} from '../workouts/use-training-plan';
import {focusLabel,weekdayLabel} from '../workouts/workout-plan';
import {supabase} from '../../lib/supabase';
import type {Task} from '../tasks/useTasks';
import {CalendarPanel} from './CalendarPanel';
import {calendarDate,calendarDateTime,eventDuration,eventTime,type CalendarEvent,CALENDAR_ZONE} from './google-calendar';
import {capitalizePtBr} from '../../lib/pt-br-format';
import {useAgendaEvents,type AgendaEvent} from './useAgendaEvents';
import type {GoogleCalendarState} from './useGoogleCalendar';
import './agenda.css';

const dateValue=(date:Date)=>`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`;
const dateObject=(value:string)=>new Date(`${value}T12:00:00Z`);
const shift=(value:string,days:number)=>{const date=dateObject(value);date.setUTCDate(date.getUTCDate()+days);return dateValue(date);};
const shortDay=(value:string)=>new Intl.DateTimeFormat('pt-BR',{weekday:'short',timeZone:'UTC'}).format(dateObject(value)).replace('.','');
const longDate=(value:string)=>capitalizePtBr(new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(dateObject(value)));
const timeOf=(value:string)=>new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:CALENDAR_ZONE}).format(new Date(value));
function startOfWeek(value:string){const d=dateObject(value);const offset=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-offset);return dateValue(d);}
function inputTime(value:string){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:CALENDAR_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));return `${parts.find(p=>p.type==='hour')?.value||'00'}:${parts.find(p=>p.type==='minute')?.value||'00'}`;}
async function enablePush(){
  if(!('Notification'in window)||!('serviceWorker'in navigator)||!('PushManager'in window)||!supabase)throw new Error('Para receber alertas, instale o TUUDO na Tela de Início e entre na sua conta.');
  const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
  if(permission!=='granted')throw new Error('Ative as notificações do TUUDO nos ajustes do iPhone.');
  const registration=await navigator.serviceWorker.ready;
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription){
    const result=await supabase.functions.invoke('push-subscriptions',{body:{action:'public-key'}});
    if(result.error||typeof result.data?.publicKey!=='string')throw new Error('O serviço de notificações ainda não está disponível.');
    const key=result.data.publicKey.replace(/-/g,'+').replace(/_/g,'/');
    const bytes=Uint8Array.from(atob(key.padEnd(Math.ceil(key.length/4)*4,'=')),character=>character.charCodeAt(0));
    subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
  }
  const saved=await supabase.functions.invoke('push-subscriptions',{body:{action:'subscribe',subscription:subscription.toJSON()}});
  if(saved.error)throw new Error('Não foi possível registrar este celular para notificações.');
}

export function AgendaScreen({calendar,demo,userId,tasks,tasksLoading,tasksBusy,tasksError='',onRetryTasks=()=>{},onToggleTask,onAddTask,onEditTask,onDeleteTask,onEnter,onDateChange}:{calendar:GoogleCalendarState;demo:boolean;userId?:string;tasks:Task[];tasksLoading:boolean;tasksBusy:boolean;tasksError?:string;onRetryTasks?:()=>void;onToggleTask:(task:Task)=>Promise<unknown>;onAddTask:(title:string)=>Promise<boolean>;onEditTask:(task:Task,title:string)=>Promise<boolean>;onDeleteTask:(task:Task)=>Promise<boolean>;onEnter:()=>void;onDateChange:(date:string)=>void}){
  const navigate=useNavigate();
  const {plan}=useTrainingPlan(userId);
  const agenda=useAgendaEvents(userId);
  const selectedDate=calendar.date||calendarDate();
  const weekStart=startOfWeek(selectedDate);
  const days=useMemo(()=>Array.from({length:7},(_,index)=>shift(weekStart,index)),[weekStart]);
  const [formOpen,setFormOpen]=useState(false),[editing,setEditing]=useState<AgendaEvent|null>(null);
  const [taskTitle,setTaskTitle]=useState(''),[taskStatus,setTaskStatus]=useState('');
  const [openTaskLimit,setOpenTaskLimit]=useState(20),[completedTaskLimit,setCompletedTaskLimit]=useState(20);
  const [editingTask,setEditingTask]=useState<Task|null>(null),[taskEditTitle,setTaskEditTitle]=useState(''),[taskToDelete,setTaskToDelete]=useState<Task|null>(null);
  const [title,setTitle]=useState(''),[notes,setNotes]=useState(''),[eventDate,setEventDate]=useState(selectedDate),[time,setTime]=useState('09:00'),[duration,setDuration]=useState(30),[reminder,setReminder]=useState<number|null>(demo?null:15),[saving,setSaving]=useState(false),[formError,setFormError]=useState('');
  const currentDay=plan?.days.find(day=>day.weekday===dateObject(selectedDate).getUTCDay()&&day.exercises.length>0);
  const cardio=(plan?.cardio||[]).filter(entry=>entry.date===selectedDate);
  const events=agenda.events.filter(event=>calendarDate(new Date(event.starts_at))===selectedDate).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
  const openTasks=tasks.filter(task=>!task.done),completedTasks=tasks.filter(task=>task.done);
  const externalEvents=calendar.date===selectedDate?calendar.events:[];
  const commitments=[...events.map(event=>({source:'tuudo' as const,event})),...externalEvents.map(event=>({source:'google' as const,event}))].sort((a,b)=>Date.parse(a.source==='tuudo'?a.event.starts_at:(a.event as CalendarEvent).start)-Date.parse(b.source==='tuudo'?b.event.starts_at:(b.event as CalendarEvent).start));
  const isToday=selectedDate===calendar.todayDate;
  const weekLabel=`${new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'short',timeZone:'UTC'}).format(dateObject(days[0]))} – ${new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'short',timeZone:'UTC'}).format(dateObject(days[6]))}`;
  function hasActivity(day:string){const weekday=dateObject(day).getUTCDay();return agenda.events.some(event=>calendarDate(new Date(event.starts_at))===day)||calendar.date===day&&calendar.events.length>0||(plan?.days.some(item=>item.weekday===weekday&&item.exercises.length>0)??false)||(plan?.cardio||[]).some(item=>item.date===day);}
  function openCreate(){setEditing(null);setTitle('');setNotes('');setEventDate(selectedDate);setTime('09:00');setDuration(30);setReminder(demo?null:15);setFormError('');setFormOpen(true);}
  function openEdit(event:AgendaEvent){setEditing(event);setTitle(event.title);setNotes(event.notes);setEventDate(calendarDate(new Date(event.starts_at)));setTime(inputTime(event.starts_at));setDuration(event.duration_minutes);setReminder(event.reminder_minutes);setFormError('');setFormOpen(true);}
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setFormError('');
    try{
      if(reminder!==null&&userId)await enablePush();
      else if(reminder!==null&&demo)throw new Error('Entre na sua conta para configurar notificações no celular.');
      const ok=await agenda.save({title,notes,starts_at:calendarDateTime(eventDate,time),duration_minutes:duration,reminder_minutes:reminder},editing?.id);
      if(!ok)throw new Error(agenda.error||'Não foi possível salvar o compromisso.');
      setFormOpen(false);
    }catch(reason){setFormError(reason instanceof Error?reason.message:'Não foi possível salvar o compromisso.');}
    finally{setSaving(false);}
  }
  async function addTask(event:FormEvent<HTMLFormElement>){event.preventDefault();setTaskStatus('');const saved=await onAddTask(taskTitle);if(saved){setTaskTitle('');setTaskStatus('Tarefa adicionada.');}else setTaskStatus('Não foi possível adicionar. Entre na conta ou tente novamente.');}
  async function saveTask(event:FormEvent<HTMLFormElement>,task:Task){event.preventDefault();const saved=await onEditTask(task,taskEditTitle);if(saved){setEditingTask(null);setTaskStatus('Tarefa atualizada.');}else setTaskStatus('Não foi possível atualizar a tarefa. Confira a conexão e tente novamente.');}
  async function confirmTaskDelete(){if(!taskToDelete)return;const saved=await onDeleteTask(taskToDelete);if(saved){setTaskStatus('Tarefa excluída.');setTaskToDelete(null);}else setTaskStatus('Não foi possível excluir a tarefa. Ela pode ter mudado em outro aparelho; atualize a lista e tente novamente.');}
  function renderTask(task:Task){return <div className="agenda-task-row" key={task.id}>{editingTask?.id===task.id?<form className="agenda-task-edit" onSubmit={event=>void saveTask(event,task)}><input aria-label={`Editar tarefa ${task.title}`} maxLength={160} required autoFocus value={taskEditTitle} onChange={event=>setTaskEditTitle(event.target.value)}/><button type="submit" className="capture" disabled={tasksBusy}>Salvar</button><button type="button" className="capture" disabled={tasksBusy} onClick={()=>setEditingTask(null)}>Cancelar</button></form>:<><label><input type="checkbox" checked={task.done} disabled={tasksBusy||Boolean(tasksError)} onChange={()=>void onToggleTask(task)}/><span>{task.title}</span></label><div className="agenda-task-actions"><button type="button" className="capture" aria-label={`Editar ${task.title}`} disabled={tasksBusy||Boolean(tasksError)} onClick={()=>{setEditingTask(task);setTaskEditTitle(task.title);setTaskStatus('');}}><Pencil size={15}/>Editar</button><button type="button" className="agenda-delete" aria-label={`Excluir ${task.title}`} disabled={tasksBusy||Boolean(tasksError)} onClick={()=>{setTaskToDelete(task);setTaskStatus('');}}><Trash2 size={16}/></button></div></>}</div>}
  return <div className="agenda-screen">
    <section className="agenda-overview panel" aria-labelledby="agenda-title">
      <div className="agenda-title-row"><div><span className="eyebrow">SEU PLANEJAMENTO</span><h2 id="agenda-title">Agenda</h2><p>Compromissos, tarefas e movimento no mesmo lugar.</p></div><NavLink className="capture agenda-shifts-link" to="/escalas"><CalendarDays size={18}/> Minhas escalas</NavLink></div>
      <div className="agenda-week-nav"><button className="capture agenda-icon-button" aria-label="Semana anterior" onClick={()=>onDateChange(shift(selectedDate,-7))}><ChevronLeft size={20}/></button><strong>{weekLabel}</strong><button className="capture agenda-icon-button" aria-label="Próxima semana" onClick={()=>onDateChange(shift(selectedDate,7))}><ChevronRight size={20}/></button><button className="capture agenda-today-button" disabled={isToday} onClick={()=>onDateChange(calendar.todayDate)}>Hoje</button></div>
      <div className="agenda-week-strip" role="group" aria-label="Escolha um dia">
        {days.map(day=><button type="button" key={day} className={`agenda-day ${day===selectedDate?'selected':''} ${day===calendar.todayDate?'is-today':''} ${hasActivity(day)?'has-activity':''}`} aria-pressed={day===selectedDate} onClick={()=>onDateChange(day)}><span>{shortDay(day)}</span><strong>{dateObject(day).getUTCDate()}</strong><i aria-hidden="true"/></button>)}
      </div>
    </section>
    {!demo&&calendar.configured&&!calendar.connected&&!calendar.silentConnecting&&<div className="calendar-connect-notice" role="status"><span>Google Agenda desconectado. Seus eventos do Google não aparecem aqui.</span><button type="button" className="capture" disabled={!calendar.sdkReady||calendar.connecting} onClick={calendar.connect}>{calendar.connecting?'Aguardando Google…':'Conectar Google Agenda'}</button></div>}

    <section className="agenda-day-panel panel" aria-labelledby="agenda-selected-day"><div className="agenda-day-heading"><div><span className="eyebrow">{isToday?'HOJE':weekdayLabel(dateObject(selectedDate).getUTCDay()).toLocaleUpperCase('pt-BR')}</span><h3 id="agenda-selected-day">{longDate(selectedDate)}</h3></div><button className="primary" onClick={openCreate}><Plus size={17}/>Novo compromisso</button></div>
      {agenda.loading?<p role="status" className="calendar-empty">Carregando sua agenda…</p>:null}
      {agenda.error&&<p role="alert" className="form-error">{agenda.error}<button type="button" className="capture" onClick={agenda.retry}>Tentar novamente</button></p>}
      <div className="agenda-timeline">
        {currentDay&&<article className="agenda-item agenda-item-workout"><span className="agenda-item-icon"><Dumbbell size={19}/></span><div><span className="agenda-item-type">TREINO PREVISTO</span><h4>{currentDay.title}</h4><p>{currentDay.exercises.length} exercícios · {currentDay.focus.map(focusLabel).join(' · ')}</p></div><button className="capture agenda-item-action" onClick={()=>navigate('/treinos')}>Abrir Treinos</button></article>}
        {cardio.map(item=><article className="agenda-item agenda-item-cardio" key={item.id}><span className="agenda-item-icon"><Footprints size={19}/></span><div><span className="agenda-item-type">CARDIO REGISTRADO</span><h4>{item.mode} · {item.minutes} min</h4><p>{item.intensity}{item.distanceKm?` · ${item.distanceKm} km`:''}</p></div><button className="capture agenda-item-action" onClick={()=>navigate('/treinos?tab=cardio')}>Ver cardio</button></article>)}
        {commitments.map(({source,event})=>source==='tuudo'?<article className="agenda-item agenda-item-personal" key={`tuudo:${event.id}`}><span className="agenda-item-time">{timeOf(event.starts_at)}</span><span className="agenda-item-icon"><CalendarDays size={18}/></span><div><span className="agenda-item-type">COMPROMISSO TUUDO</span><h4>{event.title}</h4><p>{event.duration_minutes} min{event.notes?` · ${event.notes}`:''}{event.reminder_minutes!==null?` · aviso ${event.reminder_minutes===0?'no horário':`${event.reminder_minutes} min antes`}`:''}</p></div><div className="agenda-event-actions"><button type="button" className="capture" onClick={()=>openEdit(event)}>Editar</button><button type="button" className="agenda-delete" aria-label={`Excluir ${event.title}`} disabled={agenda.busy} onClick={()=>{if(window.confirm(`Excluir “${event.title}” da Agenda?`))void agenda.remove(event.id);}}><Trash2 size={17}/></button></div></article>:<article className="agenda-item agenda-item-google" key={`google:${event.id}`}><span className="agenda-item-time">{eventTime(event)}</span><span className="agenda-item-icon"><CalendarDays size={18}/></span><div><span className="agenda-item-type">GOOGLE AGENDA · {event.calendarName}</span><h4>{event.title}</h4><p>{eventDuration(event)}{event.location?` · ${event.location}`:''}</p>{event.url&&<a href={event.url} target="_blank" rel="noopener noreferrer">Abrir no Google Agenda ↗</a>}</div></article>)}
        {!agenda.loading&&!currentDay&&!cardio.length&&!commitments.length&&<div className="agenda-empty"><CalendarDays size={24}/><h4>Seu dia está livre</h4><p>Você pode incluir um compromisso, conferir tarefas ou escolher uma atividade.</p><button type="button" className="primary" onClick={openCreate}><Plus size={17}/>Planejar meu dia</button></div>}
      </div>
      <div className="agenda-activity-shortcuts"><button type="button" className="capture" onClick={()=>navigate('/treinos?tab=cardio')}>Registrar cardio</button><button type="button" className="capture" onClick={()=>navigate('/treinos?create=quick')}>Treino avulso</button></div>
    </section>

    <section className="agenda-tasks panel"><div className="panel-heading"><h3>Tarefas em aberto</h3><span className="section-count">{openTasks.length}</span></div>{tasksLoading?<p role="status">Carregando tarefas…</p>:tasksError?<p role="alert" className="form-error">{tasksError} <button type="button" className="capture" onClick={onRetryTasks}>Tentar novamente</button></p>:openTasks.length?<><div className="agenda-task-list">{openTasks.slice(0,openTaskLimit).map(renderTask)}</div>{openTasks.length>openTaskLimit&&<button type="button" className="capture" onClick={()=>setOpenTaskLimit(limit=>limit+20)}>Carregar mais tarefas</button>}</>:<p>Você está em dia com suas tarefas.</p>}{completedTasks.length>0&&<details className="task-history"><summary>Histórico de concluídas <span>{completedTasks.length}</span></summary><div className="agenda-task-list">{completedTasks.slice(0,completedTaskLimit).map(renderTask)}</div>{completedTasks.length>completedTaskLimit&&<button type="button" className="capture" onClick={()=>setCompletedTaskLimit(limit=>limit+20)}>Carregar mais tarefas</button>}<p>Desmarque uma tarefa para reabri-la.</p></details>}<form className="agenda-add-task" onSubmit={event=>void addTask(event)}><label className="sr-only" htmlFor="agenda-task-title">Nova tarefa</label><input id="agenda-task-title" maxLength={160} required value={taskTitle} onChange={event=>setTaskTitle(event.target.value)} placeholder="Adicionar uma tarefa"/><button type="submit" className="capture" disabled={tasksBusy||tasksLoading||Boolean(tasksError)}><Plus size={17}/>Adicionar</button></form>{taskStatus&&<p role="status" className="agenda-task-status">{taskStatus}</p>}</section>

    <CalendarPanel calendar={calendar} demo={demo} full showEvents={false} onEnter={onEnter}/>

      {formOpen&&<div className="agenda-dialog-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setFormOpen(false);}}><section className="agenda-dialog panel" role="dialog" aria-modal="true" aria-labelledby="agenda-form-title"><div className="agenda-dialog-heading"><div><span className="eyebrow">{editing?'EDITAR':'NOVO'}</span><h3 id="agenda-form-title">{editing?'Compromisso':'Planejar compromisso'}</h3></div><button type="button" className="capture agenda-icon-button" aria-label="Fechar" onClick={()=>setFormOpen(false)}><X size={19}/></button></div><form onSubmit={event=>void submit(event)}><label>Título<input autoFocus required maxLength={120} value={title} onChange={event=>setTitle(event.target.value)} placeholder="Ex.: consulta, caminhada…"/></label><label>Data<input type="date" required value={eventDate} onChange={event=>setEventDate(event.target.value)}/></label><label>Horário<input type="time" required value={time} onChange={event=>setTime(event.target.value)}/></label><label>Duração<select value={duration} onChange={event=>setDuration(Number(event.target.value))}><option value="15">15 min</option><option value="30">30 min</option><option value="45">45 min</option><option value="60">1 hora</option><option value="90">1 h 30 min</option><option value="120">2 horas</option></select></label><label>Observação <span className="agenda-optional">opcional</span><textarea rows={2} maxLength={500} value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Local ou detalhes importantes"/></label><label className="agenda-reminder-label"><Bell size={17}/>Lembrete no celular<select value={reminder===null?'none':String(reminder)} onChange={event=>setReminder(event.target.value==='none'?null:Number(event.target.value))}><option value="none">Sem notificação</option><option value="0">No horário</option><option value="5">5 minutos antes</option><option value="15">15 minutos antes</option><option value="30">30 minutos antes</option><option value="60">1 hora antes</option></select></label><p className="agenda-notification-note">O aviso chega mesmo com o TUUDO fechado quando este celular permite notificações. No iPhone, abra o TUUDO pela Tela de Início e autorize os avisos.</p>{formError&&<p role="alert" className="form-error">{formError}</p>}<div className="agenda-form-actions"><button type="submit" className="primary" disabled={saving||agenda.busy}>{saving?'Salvando…':editing?'Salvar alterações':'Salvar compromisso'}</button><button type="button" className="capture" onClick={()=>setFormOpen(false)}>Cancelar</button></div></form></section></div>}
      {taskToDelete&&<div className="agenda-dialog-backdrop" role="presentation"><section className="agenda-dialog panel" role="dialog" aria-modal="true" aria-labelledby="agenda-delete-task-title"><h3 id="agenda-delete-task-title">Excluir tarefa?</h3><p>“{taskToDelete.title}” será removida desta lista.</p><div className="agenda-form-actions"><button type="button" className="capture" disabled={tasksBusy} onClick={()=>setTaskToDelete(null)}>Cancelar</button><button type="button" className="primary" disabled={tasksBusy} onClick={()=>void confirmTaskDelete()}>{tasksBusy?'Excluindo…':'Excluir tarefa'}</button></div></section></div>}
  </div>;
}
