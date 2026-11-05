import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Flame, Headphones, LockKeyhole, RotateCcw, Sparkles, Volume2, Zap } from 'lucide-react';
import { CEFR_LEVELS, completeEnglishLesson, englishCourseProgress, englishLessons, englishStreak, todayEnglishDate, type EnglishFocus, type EnglishLesson, type EnglishLevel } from './english-data';
import { useEnglishStudy } from './useEnglishStudy';
import './english.css';

type Props={userId?:string};
const focusLabel=(focus:EnglishFocus)=>focus==='personal'?'Pessoal':focus==='work'?'Profissional':'Pessoal e profissional';
const focusColor=(focus:EnglishLesson['focus'])=>focus==='work'?'work':focus==='personal'?'personal':'shared';
const levelDescription=(level:EnglishLevel)=>CEFR_LEVELS.find(item=>item.id===level)?.canDo||'';

export function EnglishScreen({userId}:Props){
  const {state,update,status,error,retry}=useEnglishStudy(userId);
  const [screen,setScreen]=useState<'home'|'lesson'|'review'>('home');
  const [lessonId,setLessonId]=useState('');
  const [phraseIndex,setPhraseIndex]=useState(0);
  const [translationVisible,setTranslationVisible]=useState(false);
  const [activityIndex,setActivityIndex]=useState(0);
  const [activityChoice,setActivityChoice]=useState<string|null>(null);
  const [orderedTokens,setOrderedTokens]=useState<number[]>([]);
  const [activityAttempted,setActivityAttempted]=useState(false);
  const [activityCorrect,setActivityCorrect]=useState(false);
  const [lessonFinished,setLessonFinished]=useState(false);
  const [focusDraft,setFocusDraft]=useState<EnglishFocus>(state.focus);
  const [levelDraft,setLevelDraft]=useState<EnglishLevel>(state.level);
  const [minutesDraft,setMinutesDraft]=useState<5|10|15>(state.dailyMinutes);
  const [showSettings,setShowSettings]=useState(false);
  const [speechError,setSpeechError]=useState('');
  const availableLessons=useMemo(()=>englishLessons.filter(item=>state.focus==='both'||item.focus==='both'||item.focus===state.focus),[state.focus]);
  const course=useMemo(()=>englishCourseProgress(availableLessons,state.level,state.completedLessonIds),[availableLessons,state.level,state.completedLessonIds]);
  const lessons=course.courseLessons;
  const completed=course.completedCount;
  const nextLesson=course.nextLesson;
  const activeLesson=englishLessons.find(item=>item.id===lessonId);
  const activities=activeLesson?[{kind:'choice' as const,prompt:activeLesson.question,options:activeLesson.options,answer:activeLesson.options[activeLesson.answer],explanation:activeLesson.explanation},...activeLesson.activities]:[];
  const activeActivity=activities[activityIndex];
  const knownPhrases=englishLessons.flatMap(item=>item.phrases.map(phrase=>({...phrase,lessonTitle:item.title}))).filter(item=>state.knownPhraseIds.includes(item.id));
  const percent=lessons.length?Math.round(completed/lessons.length*100):0;
  const streak=englishStreak(state.studyDates);
  const xp=completed*10+knownPhrases.length;

  function startLesson(lesson:EnglishLesson){setLessonId(lesson.id);setPhraseIndex(0);setTranslationVisible(false);setActivityIndex(0);setActivityChoice(null);setOrderedTokens([]);setActivityAttempted(false);setActivityCorrect(false);setLessonFinished(false);setScreen('lesson');setSpeechError('');}
  function speak(text:string){
    setSpeechError('');
    if(!('speechSynthesis' in window)){setSpeechError('A leitura em voz alta não está disponível neste navegador.');return;}
    window.speechSynthesis.cancel();const voice=new SpeechSynthesisUtterance(text);voice.lang='en-US';voice.rate=.88;window.speechSynthesis.speak(voice);
  }
  function nextPhrase(markKnown:boolean){
    if(!activeLesson)return;
    const phrase=activeLesson.phrases[phraseIndex];
    if(markKnown)update({...state,knownPhraseIds:[...new Set([...state.knownPhraseIds,phrase.id])]});
    setTranslationVisible(false);setPhraseIndex(index=>Math.min(index+1,activeLesson.phrases.length));
  }
  function checkActivity(){
    if(!activeActivity||!activeLesson||activityCorrect)return;
    const response=activeActivity.kind==='order'?orderedTokens.map(index=>activeActivity.tokens?.[index]).join(' '):activityChoice;
    const correct=response?.trim()===activeActivity.answer;
    setActivityAttempted(true);setActivityCorrect(Boolean(correct));
  }
  function continueActivity(){
    if(!activityCorrect)return;
    if(activityIndex===activities.length-1){if(activeLesson)update(completeEnglishLesson(state,activeLesson.id,todayEnglishDate()));setLessonFinished(true);return;}
    setActivityIndex(index=>index+1);setActivityChoice(null);setOrderedTokens([]);setActivityAttempted(false);setActivityCorrect(false);
  }
  function configure(event:FormEvent<HTMLFormElement>){event.preventDefault();update({...state,started:true,focus:focusDraft,level:levelDraft,dailyMinutes:minutesDraft});setShowSettings(false);}
  if(status==='loading')return <section className="panel english-loading" role="status">Carregando seu progresso de inglês…</section>;
  if(!state.started)return <main className="english-screen"><section className="english-intro panel"><img className="english-intro-mascot" src="/images/english/tuca-mascot-small.png" alt="Tuca, a tartaruga que acompanha seu aprendizado de inglês."/><span className="eyebrow">SEU NOVO MÓDULO</span><h1>Inglês para a sua vida</h1><p>Pratique um pouco por dia para conversar com confiança em situações pessoais e profissionais. Lições curtas, progresso em etapas e áudio do aparelho, sem assinatura de IA.</p><form className="english-setup" onSubmit={configure}>
      <fieldset><legend>Onde quer usar o inglês?</legend><div className="english-focus-options">{([['both','Pessoal e profissional'],['personal','Vida pessoal'],['work','Trabalho']] as [EnglishFocus,string][]).map(([value,label])=><button type="button" key={value} className={focusDraft===value?'selected':''} aria-pressed={focusDraft===value} onClick={()=>setFocusDraft(value)}>{label}</button>)}</div></fieldset>
      <label>Seu nível inicial no CEFR<select value={levelDraft} onChange={event=>setLevelDraft(event.target.value as EnglishLevel)}>{CEFR_LEVELS.map(level=><option key={level.id} value={level.id}>{level.id} · {level.title}</option>)}</select><small className="english-level-hint">{levelDescription(levelDraft)} Você pode ajustar esse ponto de partida depois.</small></label>
      <label>Quanto tempo quer estudar por dia?<select value={minutesDraft} onChange={event=>setMinutesDraft(Number(event.target.value) as 5|10|15)}><option value={5}>5 minutos</option><option value={10}>10 minutos</option><option value={15}>15 minutos</option></select></label>
      <button className="primary" type="submit"><Sparkles size={18}/> Montar meu plano <ArrowRight size={17}/></button>
    </form></section></main>;

  if(screen==='lesson'&&activeLesson){
    const phrase=activeLesson.phrases[Math.min(phraseIndex,activeLesson.phrases.length-1)];
    const totalSteps=activeLesson.phrases.length+activities.length;
    const currentStep=lessonFinished?totalSteps:phraseIndex<activeLesson.phrases.length?phraseIndex+1:activeLesson.phrases.length+activityIndex+1;
    return <main className="english-screen english-lesson-screen"><button className="capture english-back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Voltar ao plano</button><section className="english-lesson panel">
      <header className="english-lesson-heading"><div className="english-lesson-meta"><span className={`english-topic ${focusColor(activeLesson.focus)}`}>{focusLabel(activeLesson.focus)}</span><span>CEFR {activeLesson.level} · {activeLesson.minutes} min</span></div><h1>{activeLesson.title}</h1><p>{activeLesson.subtitle}</p></header>
      <div className="english-lesson-progress"><div><span>{phraseIndex<activeLesson.phrases.length?'Expressões':lessonFinished?'Concluída':'Prática'}</span><b>{currentStep} de {totalSteps}</b></div><div className="english-progress-track"><span style={{width:`${lessonFinished?100:Math.min(100,Math.round((currentStep-1)/totalSteps*100))}%`}}/></div></div>
      {phraseIndex<activeLesson.phrases.length?<article className="english-phrase-card"><span className="eyebrow">OUÇA, LEIA E REPITA</span><p className="english-phrase-text" lang="en">{phrase.english}</p><button type="button" className="english-audio" onClick={()=>speak(phrase.english)}><Volume2 size={19}/> Ouvir pronúncia</button><div className="english-translation-area">{translationVisible?<><p>{phrase.portuguese}</p><small>{phrase.tip}</small></>:<button type="button" className="capture" onClick={()=>setTranslationVisible(true)}>Ver significado e dica</button>}</div>{speechError&&<p className="form-error" role="alert">{speechError}</p>}<div className="english-phrase-actions"><button type="button" className="capture" onClick={()=>nextPhrase(false)}><RotateCcw size={16}/> Rever depois</button><button type="button" className="primary" disabled={!translationVisible} onClick={()=>nextPhrase(true)}><Check size={17}/> Já consigo lembrar</button></div></article>:lessonFinished?<article className="english-quiz-card english-completion"><CheckCircle2 size={28}/><span className="eyebrow">+10 XP</span><h2>Lição concluída!</h2><p>Você praticou expressões, completou lacunas e montou frases.</p><button type="button" className="primary" onClick={()=>setScreen('home')}>Voltar ao plano <ArrowRight size={17}/></button></article>:activeActivity?<article className="english-quiz-card"><span className="eyebrow">ATIVIDADE {activityIndex+1} DE {activities.length} · {activeActivity.kind==='choice'?'ESCOLHA A RESPOSTA':activeActivity.kind==='complete'?'COMPLETE A FRASE':'MONTE A FRASE'}</span><h2>{activeActivity.prompt}</h2>{activeActivity.kind==='order'?<><div className="english-order-answer" aria-live="polite">{orderedTokens.length?orderedTokens.map(index=><button type="button" key={`${index}-${orderedTokens.indexOf(index)}`} disabled={activityCorrect} onClick={()=>{setOrderedTokens(tokens=>tokens.filter((_,position)=>position!==orderedTokens.indexOf(index)));setActivityAttempted(false);}}>{activeActivity.tokens?.[index]}</button>):<span>Toque nas palavras na ordem correta</span>}</div><div className="english-order-options">{activeActivity.tokens?.map((token,index)=><button type="button" key={`${token}-${index}`} disabled={orderedTokens.includes(index)||activityCorrect} onClick={()=>{setOrderedTokens(tokens=>[...tokens,index]);setActivityAttempted(false);}}>{token}</button>)}</div><button type="button" className="capture english-clear-order" disabled={!orderedTokens.length||activityCorrect} onClick={()=>{setOrderedTokens([]);setActivityAttempted(false);}}>Limpar resposta</button></>:<div className="english-quiz-options">{activeActivity.options?.map(option=><button type="button" key={option} className={activityCorrect&&option===activeActivity.answer?'correct':activityAttempted&&activityChoice===option&&!activityCorrect?'incorrect':''} aria-pressed={activityChoice===option} disabled={activityCorrect} onClick={()=>{setActivityChoice(option);setActivityAttempted(false);}}>{option}{activityCorrect&&option===activeActivity.answer?<CheckCircle2 size={18}/>:null}</button>)}</div>}{activityAttempted&&<p className={activityCorrect?'english-quiz-feedback correct':'english-quiz-feedback'} role="status">{activityCorrect?`Correto! ${activeActivity.explanation}`:'Ainda não. Tente outra vez.'}</p>}<div className="english-activity-actions">{activityCorrect?<button type="button" className="primary" onClick={continueActivity}>{activityIndex===activities.length-1?'Concluir lição':'Continuar'} <ArrowRight size={17}/></button>:<button type="button" className="primary" disabled={activeActivity.kind==='order'?orderedTokens.length!==(activeActivity.tokens?.length||0):activityChoice===null} onClick={checkActivity}><Check size={17}/> Conferir</button>}</div></article>:null}
    </section></main>;
  }

  if(screen==='review')return <main className="english-screen"><button className="capture english-back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Voltar ao plano</button><section className="panel english-review"><span className="eyebrow">REVISÃO</span><h1>Suas expressões</h1><p>Frases que você marcou como conhecidas. Toque no alto-falante para praticar de novo.</p>{knownPhrases.length?<div className="english-vocabulary">{knownPhrases.map(item=><article key={item.id}><div><strong lang="en">{item.english}</strong><span>{item.portuguese}</span><small>{item.lessonTitle}</small></div><button type="button" className="english-audio" aria-label={`Ouvir ${item.english}`} onClick={()=>speak(item.english)}><Volume2 size={19}/></button></article>)}</div>:<div className="english-empty"><BookOpen size={25}/><p>As frases que você marcar como conhecidas aparecerão aqui.</p></div>}</section></main>;

  return <main className="english-screen"><header className="english-welcome panel"><img className="english-welcome-mascot" src="/images/english/tuca-mascot-small.png" alt="Tuca, seu guia de inglês."/><div className="english-welcome-copy"><span className="eyebrow">SUA TRILHA DE INGLÊS</span><h1>Um passo por dia.</h1><p>Pratique para a vida e para o trabalho.</p><div className="english-welcome-stats"><span><Flame size={16}/><b>{streak}</b> {streak===1?'dia':'dias'} seguidos</span><span><Zap size={16}/><b>{xp}</b> XP</span></div></div></header>
    {error&&<div className="english-sync-error" role="alert"><span>{error}</span><button type="button" className="capture" onClick={retry}>Tentar sincronizar</button></div>}
    <section className="english-progress-card panel"><div className="english-progress-intro"><div><span className="eyebrow">TRILHA CEFR · A1 A C2</span><h2>{course.currentLevel?`Nível ${course.currentLevel}`:'Trilha concluída'}</h2><p>{course.currentLevel?levelDescription(course.currentLevel as EnglishLevel):'Revise o conteúdo ou escolha outro ponto de partida.'} · {state.dailyMinutes} minutos por dia</p></div><span className="english-xp-badge"><Zap size={16}/> {xp} XP</span></div><div className="english-progress-summary"><span><b>{completed}</b> de {lessons.length} lições</span><b>{percent}%</b></div><div className="english-progress-track"><span style={{width:`${percent}%`}}/></div>
      {nextLesson?<div className="english-next-lesson"><div><span className="eyebrow">PRÓXIMA LIÇÃO · CEFR {nextLesson.level}</span><h3>{nextLesson.title}</h3><p>{nextLesson.subtitle}</p><small>{nextLesson.minutes} minutos · {nextLesson.phrases.length} expressões · prática variada</small></div><img className="english-learning-art" src="/images/english/learning-undraw.svg" alt="Ilustração de uma pessoa estudando."/><button className="primary" onClick={()=>startLesson(nextLesson)}><BookOpen size={18}/> Começar <ArrowRight size={17}/></button></div>:<div className="english-all-done"><CheckCircle2 size={23}/><div><strong>Você concluiu as lições disponíveis nesta trilha.</strong><p>Revise o conteúdo ou ajuste seu nível inicial. A preparação para prova também vai desenvolver leitura, escrita, compreensão oral e fala.</p></div></div>}
    </section>
    <div className="english-section-heading"><div><span className="eyebrow">LIÇÕES</span><h2>Seu plano de estudo</h2></div><button type="button" className="capture" onClick={()=>{setShowSettings(value=>!value);setFocusDraft(state.focus);setLevelDraft(state.level);setMinutesDraft(state.dailyMinutes);}}>{showSettings?'Fechar ajustes':'Ajustar plano'}</button></div>
    {showSettings&&<form className="panel english-settings" onSubmit={configure}><label>Foco<select value={focusDraft} onChange={event=>setFocusDraft(event.target.value as EnglishFocus)}><option value="both">Pessoal e profissional</option><option value="personal">Vida pessoal</option><option value="work">Trabalho</option></select></label><label>Nível inicial CEFR<select value={levelDraft} onChange={event=>setLevelDraft(event.target.value as EnglishLevel)}>{CEFR_LEVELS.map(level=><option key={level.id} value={level.id}>{level.id} · {level.title}</option>)}</select></label><label>Meta diária<select value={minutesDraft} onChange={event=>setMinutesDraft(Number(event.target.value) as 5|10|15)}><option value={5}>5 minutos</option><option value={10}>10 minutos</option><option value={15}>15 minutos</option></select></label><button className="primary">Salvar plano</button></form>}
    <p className="english-path-hint">Os níveis avançam em ordem. Cada lição reúne vocabulário pessoal ou profissional e prática variada.</p><section className="english-cefr-path" aria-label="Trilha CEFR de A1 a C2">{course.groups.map(group=>{const unlocked=course.unlockedLevels.has(group.level.id),groupDone=group.lessons.every(lesson=>state.completedLessonIds.includes(lesson.id));return <section className={`english-cefr-level${group.level.id===course.currentLevel?' current':''}${groupDone?' complete':''}`} key={group.level.id}><header><div><span className="english-cefr-badge">{group.level.id}</span><div><h3>{group.level.title}</h3><p>{group.level.canDo}</p></div></div><small>{groupDone?'Concluído':unlocked?'Em andamento':'Bloqueado'} · {group.lessons.filter(lesson=>state.completedLessonIds.includes(lesson.id)).length}/{group.lessons.length}</small></header><div className="english-lesson-list">{group.lessons.map((lesson,index)=>{const done=state.completedLessonIds.includes(lesson.id),locked=!unlocked,active=nextLesson?.id===lesson.id;return <article className={`english-lesson-row panel ${done?'done':''} ${active?'active':''} ${locked?'locked':''}`} key={lesson.id}><span className="english-lesson-number">{done?<Check size={19}/>:locked?<LockKeyhole size={16}/>:String(index+1).padStart(2,'0')}</span><div className="english-lesson-row-copy"><span className={`english-topic ${focusColor(lesson.focus)}`}>{focusLabel(lesson.focus)}</span><h3>{lesson.title}</h3><p>{lesson.subtitle}</p><small>{lesson.minutes} min · {lesson.phrases.length} expressões · 3 atividades{done?' · +10 XP':''}</small></div><button type="button" className="english-open-lesson" aria-label={`${locked?'Bloqueada':done?'Revisar':'Estudar'} ${lesson.title}`} disabled={locked} onClick={()=>startLesson(lesson)}>{locked?'Bloqueada':done?'Revisar':active?'Começar':'Estudar'} <ChevronRight size={17}/></button></article>;})}</div></section>;})}</section>
    <button type="button" className="english-review-link" onClick={()=>setScreen('review')}><Headphones size={20}/><span><b>Revisar expressões</b><small>{knownPhrases.length} {knownPhrases.length===1?'frase marcada':'frases marcadas'} como conhecidas</small></span><ChevronRight size={19}/></button>
    <p className="english-sync-note">{status==='saved'?'Seu progresso está salvo':status==='saving'?'Salvando seu progresso…':status==='error'?'Progresso salvo neste aparelho':'Conectando à sua conta…'} · Pronúncia lida pelo aparelho, sem custo de IA.</p>
  </main>;
}
