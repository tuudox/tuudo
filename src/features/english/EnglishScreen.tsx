import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Flame, Headphones, LockKeyhole, RotateCcw, Sparkles, Volume2, Zap } from 'lucide-react';
import { CEFR_LEVELS, completeEnglishLesson, englishCourseProgress, englishLessons, englishStreak, recordEnglishExam, todayEnglishDate, type EnglishFocus, type EnglishLesson, type EnglishLevel, type EnglishSkill } from './english-data';
import { englishLessonStructures, englishLessonVocabulary } from './english-lesson-content';
import { useEnglishStudy } from './useEnglishStudy';
import './english.css';

type Props={userId?:string};
type LessonCheckpoint={lessonId:string;phase:'vocabulary'|'structure'|'phrases'|'activities';vocabularyIndex:number;wordMeaningRevealed:boolean;phraseIndex:number;activityIndex:number;activityChoice:string|null;orderedTokens:number[];activityAttempted:boolean;activityCorrect:boolean};
const checkpointKey=(userId?:string)=>`tuudo.english.lesson.v1.${userId||'demo'}`;
function readLessonCheckpoint(userId?:string):LessonCheckpoint|null{try{const value=JSON.parse(localStorage.getItem(checkpointKey(userId))||'null') as Partial<LessonCheckpoint>|null;if(!value||typeof value.lessonId!=='string'||!['vocabulary','structure','phrases','activities'].includes(value.phase||'')||!Number.isInteger(value.vocabularyIndex)||!Number.isInteger(value.phraseIndex)||!Number.isInteger(value.activityIndex)||!Array.isArray(value.orderedTokens))return null;return value as LessonCheckpoint;}catch{return null;}}
const focusLabel=(focus:EnglishFocus)=>focus==='personal'?'Pessoal':focus==='work'?'Profissional':'Pessoal e profissional';
const focusColor=(focus:EnglishLesson['focus'])=>focus==='work'?'work':focus==='personal'?'personal':'shared';
const levelDescription=(level:EnglishLevel)=>CEFR_LEVELS.find(item=>item.id===level)?.canDo||'';
function chooseEnglishVoice(voices:SpeechSynthesisVoice[]){
  const english=voices.filter(voice=>voice.lang.toLowerCase().startsWith('en-'));
  const american=english.filter(voice=>voice.lang.toLowerCase()==='en-us');
  const candidates=american.length?american:english;
  const quality=(voice:SpeechSynthesisVoice)=>{
    const name=voice.name.toLowerCase();
    return (voice.lang.toLowerCase()==='en-us'?20:0)+(/natural|premium|enhanced/.test(name)?80:0)+(/aria|ava|samantha|siri|google us english/.test(name)?25:0);
  };
  return candidates.sort((a,b)=>quality(b)-quality(a))[0]||null;
}

export function EnglishScreen({userId}:Props){
  const {state,update,status,error,retry,resolveConflict}=useEnglishStudy(userId);
  const [screen,setScreen]=useState<'home'|'lesson'|'review'|'exam'>('home');
  const [examLevel,setExamLevel]=useState<EnglishLevel>('A1');
  const [examReading,setExamReading]=useState<number|null>(null);
  const [examListening,setExamListening]=useState<number|null>(null);
  const [examWriting,setExamWriting]=useState('');
  const [examSpeaking,setExamSpeaking]=useState(false);
  const [examWritingChecks,setExamWritingChecks]=useState<boolean[]>([false,false,false]);
  const [examSpeakingChecks,setExamSpeakingChecks]=useState<boolean[]>([false,false,false]);
  const [examResult,setExamResult]=useState<Record<EnglishSkill,number>|null>(null);
  const [lessonId,setLessonId]=useState('');
  const [lessonPhase,setLessonPhase]=useState<'vocabulary'|'structure'|'phrases'|'activities'>('vocabulary');
  const [vocabularyIndex,setVocabularyIndex]=useState(0);
  const [wordMeaningRevealed,setWordMeaningRevealed]=useState(false);
  const [phraseIndex,setPhraseIndex]=useState(0);
  const [activityIndex,setActivityIndex]=useState(0);
  const [activityChoice,setActivityChoice]=useState<string|null>(null);
  const [orderedTokens,setOrderedTokens]=useState<number[]>([]);
  const [activityAttempted,setActivityAttempted]=useState(false);
  const [activityCorrect,setActivityCorrect]=useState(false);
  const [lessonFinished,setLessonFinished]=useState(false);
  const [savedLesson,setSavedLesson]=useState<LessonCheckpoint|null>(()=>readLessonCheckpoint(userId));
  const [focusDraft,setFocusDraft]=useState<EnglishFocus>(state.focus);
  const [levelDraft,setLevelDraft]=useState<EnglishLevel>(state.level);
  const [minutesDraft,setMinutesDraft]=useState<5|10|15>(state.dailyMinutes);
  const [showSettings,setShowSettings]=useState(false);
  const [lessonLimits,setLessonLimits]=useState<Record<EnglishLevel,number>>({A1:20,A2:20,B1:20,B2:20,C1:20,C2:20});
  const [speechError,setSpeechError]=useState('');
  const [englishVoice,setEnglishVoice]=useState<SpeechSynthesisVoice|null>(null);
  useEffect(()=>{
    if(!('speechSynthesis' in window))return;
    const loadVoices=()=>setEnglishVoice(chooseEnglishVoice(window.speechSynthesis.getVoices()));
    loadVoices();window.speechSynthesis.addEventListener('voiceschanged',loadVoices);
    const retry=window.setTimeout(loadVoices,700);
    return ()=>{window.clearTimeout(retry);window.speechSynthesis.removeEventListener('voiceschanged',loadVoices);};
  },[]);
  const availableLessons=useMemo(()=>englishLessons.filter(item=>state.focus==='both'||item.focus==='both'||item.focus===state.focus),[state.focus]);
  const course=useMemo(()=>englishCourseProgress(availableLessons,state.level,state.completedLessonIds,state.examResults),[availableLessons,state.level,state.completedLessonIds,state.examResults]);
  const lessons=course.courseLessons;
  const completed=course.completedCount;
  const nextLesson=course.nextLesson;
  const activeLesson=englishLessons.find(item=>item.id===lessonId);
  const resumableLesson=savedLesson?englishLessons.find(item=>item.id===savedLesson.lessonId):undefined;
  const lessonVocabulary=activeLesson?englishLessonVocabulary[activeLesson.id]||[]:[];
  const lessonStructure=activeLesson?englishLessonStructures[activeLesson.id]:undefined;
  const sampleExam=availableLessons.find(item=>item.level===examLevel);
  const activities=activeLesson?[{kind:'choice' as const,prompt:activeLesson.question,options:activeLesson.options,answer:activeLesson.options[activeLesson.answer],explanation:activeLesson.explanation},...activeLesson.activities]:[];
  const activeActivity=activities[activityIndex];
  const knownPhrases=englishLessons.flatMap(item=>item.phrases.map(phrase=>({...phrase,lessonTitle:item.title}))).filter(item=>state.knownPhraseIds.includes(item.id));
  const percent=lessons.length?Math.round(completed/lessons.length*100):0;
  const streak=englishStreak(state.studyDates);
  const xp=completed*10+knownPhrases.length;
  const syncErrorBanner=error?<div className="english-sync-error" role="alert"><span>{error}</span>{error.includes('Há progresso diferente')?<><button type="button" className="capture" onClick={()=>void resolveConflict('local')}>Manter progresso deste aparelho</button><button type="button" className="capture" onClick={()=>void resolveConflict('account')}>Usar progresso da conta</button></>:<button type="button" className="capture" onClick={retry}>Tentar sincronizar</button>}</div>:null;

  useEffect(()=>{if(screen!=='lesson'||!lessonId||lessonFinished)return;const checkpoint:LessonCheckpoint={lessonId,phase:lessonPhase,vocabularyIndex,wordMeaningRevealed,phraseIndex,activityIndex,activityChoice,orderedTokens,activityAttempted,activityCorrect};try{localStorage.setItem(checkpointKey(userId),JSON.stringify(checkpoint));}catch{/* A completed session remains in memory if local storage is full. */}},[screen,lessonId,lessonPhase,vocabularyIndex,wordMeaningRevealed,phraseIndex,activityIndex,activityChoice,orderedTokens,activityAttempted,activityCorrect,lessonFinished,userId]);

  function resumeLesson(checkpoint=savedLesson){if(!checkpoint)return;setLessonId(checkpoint.lessonId);setLessonPhase(checkpoint.phase);setVocabularyIndex(checkpoint.vocabularyIndex);setWordMeaningRevealed(checkpoint.wordMeaningRevealed);setPhraseIndex(checkpoint.phraseIndex);setActivityIndex(checkpoint.activityIndex);setActivityChoice(checkpoint.activityChoice);setOrderedTokens(checkpoint.orderedTokens);setActivityAttempted(checkpoint.activityAttempted);setActivityCorrect(checkpoint.activityCorrect);setLessonFinished(false);setScreen('lesson');setSpeechError('');}
  function startLesson(lesson:EnglishLesson){if(savedLesson?.lessonId===lesson.id){resumeLesson();return;}setLessonId(lesson.id);setLessonPhase('vocabulary');setVocabularyIndex(0);setWordMeaningRevealed(false);setPhraseIndex(0);setActivityIndex(0);setActivityChoice(null);setOrderedTokens([]);setActivityAttempted(false);setActivityCorrect(false);setLessonFinished(false);setScreen('lesson');setSpeechError('');}
  function leaveLesson(){setSavedLesson(readLessonCheckpoint(userId));setScreen('home');}
  function discardCheckpoint(){try{localStorage.removeItem(checkpointKey(userId));}catch{}setSavedLesson(null);}
  function speak(text:string){
    setSpeechError('');
    if(!('speechSynthesis' in window)){setSpeechError('A leitura em voz alta não está disponível neste navegador.');return;}
    const speaker=window.speechSynthesis;
    speaker.cancel();
    const utterance=new SpeechSynthesisUtterance(text);
    const voice=chooseEnglishVoice(speaker.getVoices())||englishVoice;
    if(voice){utterance.voice=voice;utterance.lang=voice.lang;}
    else utterance.lang='en-US';
    utterance.rate=.93;utterance.pitch=1;
    utterance.onerror=event=>{if(event.error!=='canceled'&&event.error!=='interrupted')setSpeechError('Não foi possível iniciar a voz em inglês. Verifique se há uma voz inglesa ativada nas configurações do aparelho.');};
    speaker.speak(utterance);
  }
  function nextPhrase(markKnown:boolean){
    if(!activeLesson)return;
    const phrase=activeLesson.phrases[phraseIndex];
    if(markKnown)update({...state,knownPhraseIds:[...new Set([...state.knownPhraseIds,phrase.id])]});
    if(phraseIndex>=activeLesson.phrases.length-1)setLessonPhase('activities');
    else setPhraseIndex(index=>index+1);
  }
  function checkActivity(){
    if(!activeActivity||!activeLesson||activityCorrect)return;
    const response=activeActivity.kind==='order'?orderedTokens.map(index=>activeActivity.tokens?.[index]).join(' '):activityChoice;
    const correct=response?.trim()===activeActivity.answer;
    setActivityAttempted(true);setActivityCorrect(Boolean(correct));
  }
  function continueActivity(){
    if(!activityCorrect)return;
    if(activityIndex===activities.length-1){if(activeLesson)update(completeEnglishLesson(state,activeLesson.id,todayEnglishDate()));try{localStorage.removeItem(checkpointKey(userId));}catch{}setSavedLesson(null);setLessonFinished(true);return;}
    setActivityIndex(index=>index+1);setActivityChoice(null);setOrderedTokens([]);setActivityAttempted(false);setActivityCorrect(false);
  }
  function configure(event:FormEvent<HTMLFormElement>){event.preventDefault();update({...state,started:true,focus:focusDraft,level:levelDraft,dailyMinutes:minutesDraft});setShowSettings(false);}
  function startExam(level:EnglishLevel){setExamLevel(level);setExamReading(null);setExamListening(null);setExamWriting('');setExamSpeaking(false);setExamWritingChecks([false,false,false]);setExamSpeakingChecks([false,false,false]);setExamResult(null);setScreen('exam');}
  function submitExam(){const writing=Math.round(examWritingChecks.filter(Boolean).length/3*100),speaking=Math.round(examSpeakingChecks.filter(Boolean).length/3*100);const scores:Record<EnglishSkill,number>={reading:examReading===sampleExam?.answer?100:0,listening:examListening===sampleExam?.answer?100:0,writing,speaking};update(recordEnglishExam(state,examLevel,scores));setExamResult(scores);}
  if(status==='loading')return <section className="panel english-loading" role="status">Carregando seu progresso de inglês…</section>;
  if(!state.started)return <main className="english-screen"><section className="english-intro panel"><img className="english-intro-mascot" src="/images/english/tuca-mascot-small.png" alt="Tuca, a tartaruga que acompanha seu aprendizado de inglês."/><span className="eyebrow">SEU NOVO MÓDULO</span><h2>Inglês para a sua vida</h2><p>Pratique um pouco por dia para conversar com confiança em situações pessoais e profissionais. Lições curtas, progresso em etapas e áudio do aparelho, sem assinatura de IA.</p><article className="english-first-lesson-preview"><span className="eyebrow">PRIMEIRA LIÇÃO · CEFR A1</span><h3>{englishLessons[0].title}</h3><p>{englishLessons[0].subtitle}</p><ul>{englishLessons[0].phrases.slice(0,2).map(phrase=><li key={phrase.id}><strong lang="en">{phrase.english}</strong><span>{phrase.portuguese}</span></li>)}</ul></article><form className="english-setup" onSubmit={configure}>
      <fieldset><legend>Onde quer usar o inglês?</legend><div className="english-focus-options">{([['both','Pessoal e profissional'],['personal','Vida pessoal'],['work','Trabalho']] as [EnglishFocus,string][]).map(([value,label])=><button type="button" key={value} className={focusDraft===value?'selected':''} aria-pressed={focusDraft===value} onClick={()=>setFocusDraft(value)}>{label}</button>)}</div></fieldset>
      <label>Seu nível inicial no CEFR<select value={levelDraft} onChange={event=>setLevelDraft(event.target.value as EnglishLevel)}>{CEFR_LEVELS.map(level=><option key={level.id} value={level.id}>{level.id} · {level.title}</option>)}</select><small className="english-level-hint">{levelDescription(levelDraft)} Você pode ajustar esse ponto de partida depois.</small></label>
      <label>Quanto tempo quer estudar por dia?<select value={minutesDraft} onChange={event=>setMinutesDraft(Number(event.target.value) as 5|10|15)}><option value={5}>5 minutos</option><option value={10}>10 minutos</option><option value={15}>15 minutos</option></select></label>
      <button className="primary" type="submit"><Sparkles size={18}/> Montar meu plano <ArrowRight size={17}/></button>
    </form></section></main>;

  if(screen==='lesson'&&activeLesson){
    const phrase=activeLesson.phrases[Math.min(phraseIndex,activeLesson.phrases.length-1)];
    const vocabularyCard=lessonVocabulary[vocabularyIndex];
    const totalSteps=lessonVocabulary.length+1+activeLesson.phrases.length+activities.length;
    const currentStep=lessonFinished?totalSteps:lessonPhase==='vocabulary'?vocabularyIndex+1:lessonPhase==='structure'?lessonVocabulary.length+1:lessonPhase==='phrases'?lessonVocabulary.length+1+phraseIndex+1:lessonVocabulary.length+1+activeLesson.phrases.length+activityIndex+1;
    const phaseLabel=lessonFinished?'Concluída':lessonPhase==='vocabulary'?'Palavras':lessonPhase==='structure'?'Estrutura':lessonPhase==='phrases'?'Frases':'Prática';
    const progressPercent=lessonFinished?100:Math.min(100,Math.round((currentStep-1)/totalSteps*100));
    return <main className="english-screen english-lesson-screen">
      <button className="capture english-back" onClick={leaveLesson}><ArrowLeft size={17}/> Voltar ao plano</button>{syncErrorBanner}
      <section className="english-lesson panel">
        <header className="english-lesson-heading">
          <div className="english-lesson-meta"><span className={'english-topic '+focusColor(activeLesson.focus)}>{focusLabel(activeLesson.focus)}</span><span>CEFR {activeLesson.level} · {activeLesson.minutes} min</span></div>
          <h2>{activeLesson.title}</h2><p>{activeLesson.subtitle}</p>
        </header>
        <div className="english-lesson-progress"><div><span>{phaseLabel}</span><b>{currentStep} de {totalSteps}</b></div><div className="english-progress-track"><span style={{width:progressPercent+'%'}}/></div></div>

        {lessonPhase==='vocabulary'&&vocabularyCard&&<article className="english-learning-card english-vocabulary-card">
          <span className="eyebrow">PASSO 1 · CONHEÇA AS PALAVRAS</span><span className="english-word-count">Palavra {vocabularyIndex+1} de {lessonVocabulary.length}</span>
          <h2 lang="en">{vocabularyCard.word}</h2><button type="button" className="english-audio" onClick={()=>speak(vocabularyCard.word)}><Volume2 size={17}/> Ouvir palavra</button>
          {wordMeaningRevealed?<><p className="english-word-meaning">{vocabularyCard.meaning}</p><div className="english-memory-link"><strong>Associação para lembrar</strong><p>{vocabularyCard.memoryLink}</p></div><div className="english-word-example"><span>Exemplo</span><p lang="en">{vocabularyCard.example}</p><button type="button" className="english-audio" onClick={()=>speak(vocabularyCard.example)}><Volume2 size={17}/> Ouvir exemplo</button></div></>:<div className="english-word-recall"><p>Tente lembrar o significado antes de revelar.</p><button type="button" className="capture" onClick={()=>setWordMeaningRevealed(true)}>Mostrar significado</button></div>}
          {speechError&&<p className="form-error" role="alert">{speechError}</p>}
          <div className="english-phrase-actions"><button type="button" className="capture" disabled={vocabularyIndex===0} onClick={()=>{setVocabularyIndex(index=>Math.max(0,index-1));setWordMeaningRevealed(false);}}><ArrowLeft size={16}/> Anterior</button><button type="button" className="primary" disabled={vocabularyIndex===0&&!wordMeaningRevealed} onClick={()=>{setWordMeaningRevealed(false);if(vocabularyIndex===lessonVocabulary.length-1)setLessonPhase('structure');else setVocabularyIndex(index=>index+1);}}>{vocabularyIndex===lessonVocabulary.length-1?'Ver estrutura':'Próxima palavra'} <ArrowRight size={16}/></button></div>
        </article>}

        {lessonPhase==='structure'&&lessonStructure&&<article className="english-learning-card english-structure-card">
          <span className="eyebrow">PASSO 2 · ENTENDA A ESTRUTURA</span><h2>{lessonStructure.pattern}</h2><p>{lessonStructure.explanation}</p>
          <div className="english-word-example"><span>Veja no contexto</span><p lang="en">{lessonStructure.example}</p><button type="button" className="english-audio" onClick={()=>speak(lessonStructure.example)}><Volume2 size={17}/> Ouvir exemplo</button></div>
          <div className="english-phrase-actions"><button type="button" className="capture" onClick={()=>{setLessonPhase('vocabulary');setVocabularyIndex(lessonVocabulary.length-1);setWordMeaningRevealed(false);}}><ArrowLeft size={16}/> Revisar palavras</button><button type="button" className="primary" onClick={()=>{setLessonPhase('phrases');setPhraseIndex(0);}}>Agora veja as frases <ArrowRight size={16}/></button></div>
        </article>}

        {lessonPhase==='phrases'&&phrase&&<article className="english-phrase-card">
          <span className="eyebrow">PASSO 3 · FRASES NO CONTEXTO · {phraseIndex+1} DE {activeLesson.phrases.length}</span><p className="english-phrase-text" lang="en">{phrase.english}</p>
          <button type="button" className="english-audio" onClick={()=>speak(phrase.english)}><Volume2 size={19}/> Ouvir frase</button>
          <div className="english-translation-area"><p>{phrase.portuguese}</p><small>{phrase.tip}</small></div>
          {speechError&&<p className="form-error" role="alert">{speechError}</p>}
          <div className="english-phrase-actions"><button type="button" className="capture" onClick={()=>nextPhrase(false)}><RotateCcw size={16}/> Rever depois</button><button type="button" className="primary" onClick={()=>nextPhrase(true)}><Check size={17}/> Já consigo lembrar</button></div>
        </article>}

        {lessonFinished?<article className="english-quiz-card english-completion"><CheckCircle2 size={28}/><span className="eyebrow">+10 XP</span><h2>Lição concluída!</h2><p>Você conheceu as palavras, entendeu uma estrutura e praticou frases com exercícios.</p><button type="button" className="primary" onClick={()=>{discardCheckpoint();setScreen('home');}}>Voltar ao plano <ArrowRight size={17}/></button></article>:lessonPhase==='activities'&&activeActivity?<article className="english-quiz-card"><span className="eyebrow">PASSO 4 · ATIVIDADE {activityIndex+1} DE {activities.length} · {activeActivity.kind==='choice'?'ESCOLHA A RESPOSTA':activeActivity.kind==='complete'?'COMPLETE A FRASE':'MONTE A FRASE'}</span><h2>{activeActivity.prompt}</h2>{activeActivity.kind==='order'?<><div className="english-order-answer" aria-live="polite">{orderedTokens.length?orderedTokens.map((index,position)=><button type="button" key={index+'-'+position} disabled={activityCorrect} onClick={()=>{setOrderedTokens(tokens=>tokens.filter((_,i)=>i!==position));setActivityAttempted(false);}}>{activeActivity.tokens?.[index]}</button>):<span>Toque nas palavras na ordem correta</span>}</div><div className="english-order-options">{activeActivity.tokens?.map((token,index)=><button type="button" key={token+'-'+index} disabled={orderedTokens.includes(index)||activityCorrect} onClick={()=>{setOrderedTokens(tokens=>[...tokens,index]);setActivityAttempted(false);}}>{token}</button>)}</div><button type="button" className="capture english-clear-order" disabled={!orderedTokens.length||activityCorrect} onClick={()=>{setOrderedTokens([]);setActivityAttempted(false);}}>Limpar resposta</button></>:<div className="english-quiz-options">{activeActivity.options?.map(option=><button type="button" key={option} className={activityCorrect&&option===activeActivity.answer?'correct':activityAttempted&&activityChoice===option&&!activityCorrect?'incorrect':''} aria-pressed={activityChoice===option} disabled={activityCorrect} onClick={()=>{setActivityChoice(option);setActivityAttempted(false);}}>{option}{activityCorrect&&option===activeActivity.answer?<CheckCircle2 size={18}/>:null}</button>)}</div>}{activityAttempted&&<p className={activityCorrect?'english-quiz-feedback correct':'english-quiz-feedback'} role="status">{activityCorrect?'Correto! '+activeActivity.explanation:'Resposta correta: '+activeActivity.answer+'. '+activeActivity.explanation}</p>}<div className="english-activity-actions">{activityCorrect?<button type="button" className="primary" onClick={continueActivity}>{activityIndex===activities.length-1?'Concluir lição':'Continuar'} <ArrowRight size={17}/></button>:<button type="button" className="primary" disabled={activeActivity.kind==='order'?!orderedTokens.length:activityChoice===null} onClick={checkActivity}><Check size={17}/> Conferir</button>}</div></article>:null}
      </section>
    </main>;
  }

  if(screen==='review')return <main className="english-screen"><button className="capture english-back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Voltar ao plano</button>{syncErrorBanner}<section className="panel english-review"><span className="eyebrow">REVISÃO</span><h2>Suas expressões</h2><p>Frases que você marcou como conhecidas. Toque no alto-falante para praticar de novo.</p>{knownPhrases.length?<div className="english-vocabulary">{knownPhrases.map(item=><article key={item.id}><div><strong lang="en">{item.english}</strong><span>{item.portuguese}</span><small>{item.lessonTitle}</small></div><button type="button" className="english-audio" aria-label={`Ouvir ${item.english}`} onClick={()=>speak(item.english)}><Volume2 size={19}/></button></article>)}</div>:<div className="english-empty"><BookOpen size={25}/><p>As frases que você marcar como conhecidas aparecerão aqui.</p></div>}</section></main>;

  if(screen==='exam'){
    const sample=sampleExam,skills:[EnglishSkill,string,string][]=[['reading','Leitura','Leia a frase e escolha o significado correto.'],['listening','Compreensão oral','Ouça a frase sem olhar o texto e escolha o que entendeu.'],['writing','Escrita','Escreva 2 ou 3 frases em inglês sobre o tema desta unidade.'],['speaking','Fala','Fale em voz alta por pelo menos 20 segundos sobre o tema.']];
    const passage=sample?.phrases[0]?.english||'I work with a team and share clear updates.';
    const options=sample?.options||['A frase principal da unidade','Uma pergunta sobre o clima','Uma instrução de viagem'];
    const writingPrompts=['Escrevi ao menos duas frases completas.','Usei vocabulário estudado neste nível.','Revisei a ordem das palavras e a clareza.'];
    const speakingPrompts=['Falei por pelo menos 20 segundos.','Usei vocabulário estudado neste nível.','Consegui expressar a ideia com clareza.'];
    const toggle=(values:boolean[],set:(next:boolean[])=>void,index:number)=>set(values.map((value,i)=>i===index?!value:value));
    if(!sample)return <main className="english-screen"><button className="capture english-back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Voltar à trilha</button>{syncErrorBanner}<section className="panel"><h2>Simulado indisponível</h2><p>Não há lições disponíveis neste nível com o foco escolhido.</p></section></main>;
    return <main className="english-screen english-exam-screen"><button className="capture english-back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Voltar à trilha</button>{syncErrorBanner}<section className="panel english-exam-card"><span className="eyebrow">CHECKPOINT FORMATIVO · CEFR {examLevel}</span><h2>Simulado do nível {examLevel}</h2><p>Quatro partes curtas para acompanhar sua evolução. Não é uma prova oficial nem substitui uma avaliação de proficiência.</p>
      {examResult?<><div className="english-exam-result"><strong>{Math.round((examResult.reading+examResult.listening+examResult.writing+examResult.speaking)/4)}%</strong><span>{(state.examResults[examLevel]?.passed)?`Nível ${examLevel} concluído`:'Ainda não atingiu 70%. Você pode rever as lições e tentar novamente.'}</span></div><div className="english-skill-grid">{skills.map(([id,label])=><article key={id}><span>{label}</span><b>{examResult[id]}%</b><div className="english-skill-track"><i style={{width:`${examResult[id]}%`}}/></div></article>)}</div><button className="primary" onClick={()=>setScreen('home')}>Voltar à trilha <ArrowRight size={17}/></button></>:<>
      <fieldset className="english-exam-part"><legend>1 · Leitura</legend><p lang="en">{passage}</p><p>{sample.question}</p><div className="english-quiz-options">{options.map((option,index)=><button type="button" key={option} aria-pressed={examReading===index} className={examReading===index?'selected':''} onClick={()=>setExamReading(index)}>{option}</button>)}</div></fieldset>
      <fieldset className="english-exam-part"><legend>2 · Compreensão oral</legend><button type="button" className="english-audio" onClick={()=>speak(options[sample.answer])}><Volume2 size={18}/> Ouvir resposta em inglês</button><p>{sample.question} Ouça sem ler e escolha o que ouviu.</p><div className="english-quiz-options">{options.map((option,index)=><button type="button" key={option} aria-pressed={examListening===index} className={examListening===index?'selected':''} onClick={()=>setExamListening(index)}>{option}</button>)}</div></fieldset>
      <fieldset className="english-exam-part"><legend>3 · Escrita</legend><label htmlFor="english-exam-writing">Escreva algumas frases em inglês sobre: <b>{sample.title.toLowerCase()}</b></label><textarea id="english-exam-writing" rows={4} value={examWriting} onChange={event=>setExamWriting(event.target.value)} placeholder="Escreva sua resposta em inglês…"/><p>Autoavaliação:</p>{writingPrompts.map((prompt,index)=><label className="english-self-check" key={prompt}><input type="checkbox" checked={examWritingChecks[index]} onChange={()=>toggle(examWritingChecks,setExamWritingChecks,index)}/>{prompt}</label>)}</fieldset>
      <fieldset className="english-exam-part"><legend>4 · Fala</legend><p>Fale por pelo menos 20 segundos sobre: <b>{sample.title.toLowerCase()}</b></p><button type="button" className={`english-audio${examSpeaking?' selected':''}`} onClick={()=>setExamSpeaking(value=>!value)}>{examSpeaking?'Prática de fala registrada':'Marcar fala praticada'}</button>{speakingPrompts.map((prompt,index)=><label className="english-self-check" key={prompt}><input type="checkbox" checked={examSpeakingChecks[index]} onChange={()=>toggle(examSpeakingChecks,setExamSpeakingChecks,index)}/>{prompt}</label>)}</fieldset>
      <p className="english-exam-note">Leitura e compreensão oral são corrigidas pelas respostas. Escrita e fala usam autoavaliação; nenhum áudio ou texto é enviado a um serviço externo.</p><button className="primary" disabled={examReading===null||examListening===null||examWriting.trim().length<12||!examSpeaking} onClick={submitExam}><Check size={17}/> Ver meu resultado</button>
      </>}
    </section></main>;
  }

  return <main className="english-screen"><header className="english-welcome panel"><img className="english-welcome-mascot" src="/images/english/tuca-mascot-small.png" alt="Tuca, seu guia de inglês."/><div className="english-welcome-copy"><span className="eyebrow">SUA TRILHA DE INGLÊS</span><h2>Um passo por dia.</h2><p>Pratique para a vida e para o trabalho.</p><div className="english-welcome-stats"><span><Flame size={16}/><b>{streak}</b> {streak===1?'dia':'dias'} seguidos</span><span><Zap size={16}/><b>{xp}</b> XP</span></div></div></header>
    {syncErrorBanner}
    {resumableLesson&&<section className="english-resume-card panel" aria-label="Lição interrompida"><div><span className="eyebrow">LIÇÃO INTERROMPIDA</span><h2>{resumableLesson.title}</h2><p>Seu progresso ficou salvo neste aparelho.</p></div><button type="button" className="primary" onClick={()=>resumeLesson(savedLesson)}><BookOpen size={18}/> Continuar de onde parou <ArrowRight size={17}/></button></section>}
    <section className="english-progress-card panel"><div className="english-progress-intro"><div><span className="eyebrow">TRILHA CEFR · A1 A C2</span><h2>{course.currentLevel?`Nível ${course.currentLevel}`:'Trilha concluída'}</h2><p>{course.currentLevel?levelDescription(course.currentLevel as EnglishLevel):'Revise o conteúdo ou escolha outro ponto de partida.'} · {state.dailyMinutes} minutos por dia</p></div><span className="english-xp-badge"><Zap size={16}/> {xp} XP</span></div><div className="english-progress-summary"><span><b>{completed}</b> de {lessons.length} lições</span><b>{percent}%</b></div><div className="english-progress-track"><span style={{width:`${percent}%`}}/></div>
      {nextLesson?<div className="english-next-lesson"><div><span className="eyebrow">PRÓXIMA LIÇÃO · CEFR {nextLesson.level}</span><h3>{nextLesson.title}</h3><p>{nextLesson.subtitle}</p><small>{nextLesson.minutes} minutos · {nextLesson.phrases.length} expressões · prática variada</small></div><img className="english-learning-art" src="/images/english/learning-undraw.svg" alt="Ilustração de uma pessoa estudando."/><button className="primary" onClick={()=>startLesson(nextLesson)}><BookOpen size={18}/> Começar <ArrowRight size={17}/></button></div>:course.examLevel?<div className="english-next-lesson"><div><span className="eyebrow">LIÇÕES CONCLUÍDAS · CEFR {course.examLevel}</span><h3>Faça o checkpoint deste nível</h3><p>Mostre como está nas quatro habilidades e desbloqueie a próxima etapa.</p></div><button className="primary" onClick={()=>startExam(course.examLevel!)}>Fazer simulado <ArrowRight size={17}/></button></div>:<div className="english-all-done"><CheckCircle2 size={23}/><div><strong>Você concluiu as lições disponíveis nesta trilha.</strong><p>Revise o conteúdo ou ajuste seu nível inicial. A preparação para prova também vai desenvolver leitura, escrita, compreensão oral e fala.</p></div></div>}
    </section>
    <section className="english-skills panel" aria-label="Progresso nas quatro habilidades"><div className="english-skills-heading"><div><span className="eyebrow">SEU DESENVOLVIMENTO</span><h2>Quatro habilidades</h2></div><span>Notas médias dos simulados</span></div><div className="english-skill-grid">{([['reading','Leitura'],['listening','Compreensão oral'],['writing','Escrita'],['speaking','Fala']] as [EnglishSkill,string][]).map(([skill,label])=>{const stats=state.skillStats[skill],score=stats.attempts?Math.round(stats.scoreTotal/stats.attempts):0;return <article key={skill}><div><span>{label}</span><b>{stats.attempts?`${score}%`:'—'}</b></div><div className="english-skill-track"><i style={{width:`${score}%`}}/></div><small>{stats.attempts?`${stats.attempts} ${stats.attempts===1?'avaliação':'avaliações'} · melhor ${stats.bestScore}%`:'Aparece após o primeiro simulado'}</small></article>;})}</div><p className="english-skill-tip">{Object.values(state.skillStats).some(item=>item.attempts)?(()=>{const names:Record<EnglishSkill,string>={reading:'leitura',listening:'compreensão oral',writing:'escrita',speaking:'fala'},weakest=(Object.keys(state.skillStats) as EnglishSkill[]).filter(skill=>state.skillStats[skill].attempts).sort((a,b)=>state.skillStats[a].scoreTotal/state.skillStats[a].attempts-state.skillStats[b].scoreTotal/state.skillStats[b].attempts)[0];return weakest?`Sua menor média está em ${names[weakest]}. Priorize essa habilidade nas próximas práticas.`:'Faça um simulado para ver seu ponto de partida.'})():'Faça o checkpoint do seu nível para registrar seu primeiro ponto de partida.'}</p></section>
    <div className="english-section-heading"><div><span className="eyebrow">LIÇÕES</span><h2>Seu plano de estudo</h2></div><button type="button" className="capture" onClick={()=>{setShowSettings(value=>!value);setFocusDraft(state.focus);setLevelDraft(state.level);setMinutesDraft(state.dailyMinutes);}}>{showSettings?'Fechar ajustes':'Ajustar plano'}</button></div>
    {showSettings&&<form className="panel english-settings" onSubmit={configure}><label>Foco<select value={focusDraft} onChange={event=>setFocusDraft(event.target.value as EnglishFocus)}><option value="both">Pessoal e profissional</option><option value="personal">Vida pessoal</option><option value="work">Trabalho</option></select></label><label>Nível inicial CEFR<select value={levelDraft} onChange={event=>setLevelDraft(event.target.value as EnglishLevel)}>{CEFR_LEVELS.map(level=><option key={level.id} value={level.id}>{level.id} · {level.title}</option>)}</select></label><label>Meta diária<select value={minutesDraft} onChange={event=>setMinutesDraft(Number(event.target.value) as 5|10|15)}><option value={5}>5 minutos</option><option value={10}>10 minutos</option><option value={15}>15 minutos</option></select></label><button className="primary">Salvar plano</button></form>}
    <p className="english-path-hint">Cada nível termina com um checkpoint de prática. A nota de 70% libera o próximo nível dentro do TUUDO; escrita e fala são autoavaliadas. O resultado é indicativo e não substitui uma prova oficial de proficiência.</p><section className="english-cefr-path" aria-label="Trilha CEFR de A1 a C2">{course.groups.map(group=>{const unlocked=course.unlockedLevels.has(group.level.id),groupDone=group.lessons.every(lesson=>state.completedLessonIds.includes(lesson.id)),result=state.examResults[group.level.id],examReady=unlocked&&groupDone&&!result?.passed,lessonLimit=lessonLimits[group.level.id]??20;return <section className={`english-cefr-level${group.level.id===course.currentLevel?' current':''}${groupDone&&result?.passed?' complete':''}`} key={group.level.id}><header><div><span className="english-cefr-badge">{group.level.id}</span><div><h3>{group.level.title}</h3><p>{group.level.canDo}</p></div></div><small>{result?.passed?'Checkpoint concluído':groupDone?'Lições concluídas · checkpoint pendente':unlocked?'Em andamento':'Bloqueado'} · {group.lessons.filter(lesson=>state.completedLessonIds.includes(lesson.id)).length}/{group.lessons.length}</small></header><div className="english-lesson-list">{group.lessons.slice(0,lessonLimit).map((lesson,index)=>{const done=state.completedLessonIds.includes(lesson.id),locked=!unlocked,active=nextLesson?.id===lesson.id;return <article className={`english-lesson-row panel ${done?'done':''} ${active?'active':''} ${locked?'locked':''}`} key={lesson.id}><span className="english-lesson-number">{done?<Check size={19}/>:locked?<LockKeyhole size={16}/>:String(index+1).padStart(2,'0')}</span><div className="english-lesson-row-copy"><span className={`english-topic ${focusColor(lesson.focus)}`}>{focusLabel(lesson.focus)}</span><h3>{lesson.title}</h3><p>{lesson.subtitle}</p><small>{lesson.minutes} min · {lesson.phrases.length} expressões · 3 atividades{done?' · +10 XP':''}</small></div><button type="button" className="english-open-lesson" aria-label={`${locked?'Bloqueada':done?'Revisar':'Estudar'} ${lesson.title}`} disabled={locked} onClick={()=>startLesson(lesson)}>{locked?'Bloqueada':done?'Revisar':active?'Começar':'Estudar'} <ChevronRight size={17}/></button></article>;})}</div>{group.lessons.length>lessonLimit&&<button type="button" className="capture english-load-more" onClick={()=>setLessonLimits(current=>({...current,[group.level.id]:lessonLimit+20}))}>Carregar mais lições</button>}{(examReady||result?.passed)&&<div className="english-level-exam"><div><b>{result?.passed?`Checkpoint ${group.level.id} concluído`: `Prática de nível ${group.level.id}`}</b><small>{result?.passed?`Melhor resultado: ${result.bestScore}% · ${result.attempts} ${result.attempts===1?'tentativa':'tentativas'}`:result?.attempts?`Último resultado ${result.lastScore}% · necessário 70%`:'Leitura, escuta, escrita e fala'}</small></div><button type="button" className={result?.passed?'capture':'primary'} onClick={()=>startExam(group.level.id)}>{result?.passed?'Refazer prática':'Fazer prática'} <ArrowRight size={16}/></button></div>}</section>;})}</section>
    <button type="button" className="english-review-link" onClick={()=>setScreen('review')}><Headphones size={20}/><span><b>Revisar expressões</b><small>{knownPhrases.length} {knownPhrases.length===1?'frase marcada':'frases marcadas'} como conhecidas</small></span><ChevronRight size={19}/></button>
    <p className="english-sync-note">{status==='saved'?'Seu progresso está salvo':status==='saving'?'Salvando seu progresso…':status==='error'?'Progresso salvo neste aparelho':'Conectando à sua conta…'} · Pronúncia lida pelo aparelho, sem custo de IA.</p>
  </main>;
}
