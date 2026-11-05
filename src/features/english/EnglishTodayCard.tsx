import { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Flame, Languages, Zap } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { englishCourseProgress, englishLessons, englishStreak, todayEnglishDate } from './english-data';
import { useEnglishStudy } from './useEnglishStudy';

export function EnglishTodayCard({userId}:{userId?:string}){
  const {state,status}=useEnglishStudy(userId);
  const lessons=useMemo(()=>englishLessons.filter(item=>state.focus==='both'||item.focus==='both'||item.focus===state.focus),[state.focus]);
  const course=englishCourseProgress(lessons,state.level,state.completedLessonIds,state.examResults);
  const nextLesson=course.nextLesson;
  const completed=course.completedCount;
  const studiedToday=state.studyDates.includes(todayEnglishDate());
  const streak=englishStreak(state.studyDates);
  const xp=completed*10+state.knownPhraseIds.length;
  const label=!state.started?'Monte seu plano de inglês':studiedToday?'Sua lição de hoje está feita':'Reserve alguns minutos para o inglês';
  const message=!state.started?'Escolha seu foco e comece com uma lição curta.':studiedToday?'Boa! Você já praticou hoje. Continue a trilha quando quiser.':streak>0?`Sua sequência de ${streak} ${streak===1?'dia':'dias'} continua com uma lição hoje.`:'Uma lição curta já é um bom começo para hoje.';
  const action=!state.started?'Começar inglês':nextLesson?'Estudar agora':course.examLevel?'Fazer simulado':'Revisar inglês';

  return <section className={`today-english-card panel${studiedToday?' is-done':''}`} aria-labelledby="today-english-title" aria-busy={status==='loading'}>
    <img src="/images/english/tuca-mascot-small.png" alt="Tuca, mascote do módulo de inglês."/>
    <div className="today-english-copy">
      <div className="today-english-title-row"><span className="today-english-icon"><Languages size={18}/></span><div><span className="eyebrow">SEU PRÓXIMO PASSO</span><h2 id="today-english-title">{label}</h2></div></div>
      <p>{status==='loading'?'Carregando seu progresso…':message}</p>
      <div className="today-english-meta">
        {streak>0&&<span><Flame size={14}/>{streak} {streak===1?'dia':'dias'} seguidos</span>}
        {state.started&&course.currentLevel&&<span>CEFR {course.currentLevel}</span>}
        {state.started&&<span><Zap size={14}/>{xp} XP</span>}
        {state.started&&<span>{studiedToday?<CheckCircle2 size={14}/>:null}{studiedToday?'1 lição hoje':'Meta: '+state.dailyMinutes+' min/dia'}</span>}
      </div>
    </div>
    <NavLink to="/ingles" className="today-english-action">{action}<ArrowRight size={16}/></NavLink>
  </section>;
}
