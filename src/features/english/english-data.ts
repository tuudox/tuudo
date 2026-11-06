export type EnglishFocus='both'|'personal'|'work';
export type EnglishLevel='A1'|'A2'|'B1'|'B2'|'C1'|'C2';
export const CEFR_LEVELS: {id:EnglishLevel;title:string;canDo:string}[]=[
  {id:'A1',title:'Iniciante',canDo:'Apresentar-se e trocar informações muito simples.'},
  {id:'A2',title:'Básico',canDo:'Resolver conversas rotineiras sobre assuntos familiares.'},
  {id:'B1',title:'Intermediário',canDo:'Explicar experiências, planos e situações conhecidas.'},
  {id:'B2',title:'Intermediário avançado',canDo:'Participar com autonomia e defender opiniões com clareza.'},
  {id:'C1',title:'Avançado',canDo:'Usar o idioma com flexibilidade em contextos sociais e profissionais.'},
  {id:'C2',title:'Domínio avançado',canDo:'Expressar nuances com precisão em situações complexas.'},
];
export const cefrLevelIndex=(level:EnglishLevel)=>CEFR_LEVELS.findIndex(item=>item.id===level);
export type EnglishSkill='reading'|'listening'|'writing'|'speaking';
export type EnglishSkillStats=Record<EnglishSkill,{attempts:number;scoreTotal:number;bestScore:number}>;
export type EnglishExamResult={attempts:number;lastScore:number;bestScore:number;passed:boolean};
export type EnglishStudy={started:boolean;focus:EnglishFocus;level:EnglishLevel;dailyMinutes:5|10|15;completedLessonIds:string[];knownPhraseIds:string[];studyDates:string[];skillStats:EnglishSkillStats;examResults:Partial<Record<EnglishLevel,EnglishExamResult>>};
export type EnglishPhrase={id:string;english:string;portuguese:string;tip:string};
export type EnglishActivity={kind:'complete'|'order';prompt:string;options?:string[];tokens?:string[];answer:string;explanation:string};
export type EnglishLesson={id:string;title:string;subtitle:string;minutes:number;focus:Exclude<EnglishFocus,'both'>|'both';level:EnglishLevel;phrases:EnglishPhrase[];question:string;options:string[];answer:number;explanation:string;activities:EnglishActivity[]};

export const emptyEnglishStudy:EnglishStudy={started:false,focus:'both',level:'A1',dailyMinutes:10,completedLessonIds:[],knownPhraseIds:[],studyDates:[],skillStats:{reading:{attempts:0,scoreTotal:0,bestScore:0},listening:{attempts:0,scoreTotal:0,bestScore:0},writing:{attempts:0,scoreTotal:0,bestScore:0},speaking:{attempts:0,scoreTotal:0,bestScore:0}},examResults:{}};

export const englishLessons:EnglishLesson[]=[
  {id:'introductions',title:'Apresente-se em inglês',subtitle:'Conheça alguém e conte o que você faz.',minutes:8,focus:'both',level:'A1',phrases:[
    {id:'intro-hi',english:"Hi, I'm Marcio.",portuguese:'Oi, eu sou o Marcio.',tip:"I'm é a forma curta de I am: eu sou ou estou."},
    {id:'intro-work',english:'I work offshore.',portuguese:'Eu trabalho embarcado.',tip:'Offshore descreve o trabalho realizado no mar, longe da costa.'},
    {id:'intro-what',english:'What do you do?',portuguese:'O que você faz?',tip:'Uma forma comum de perguntar sobre o trabalho de alguém.'},
    {id:'intro-meet',english:'Nice to meet you.',portuguese:'Prazer em conhecer você.',tip:'Use ao conhecer uma pessoa pela primeira vez.'},
  ],question:'Como dizer “Eu trabalho embarcado”?',options:['I work offshore.','I live offshore.','I like the ocean.'],answer:0,explanation:'I work offshore = Eu trabalho embarcado.',activities:[
    {kind:'complete',prompt:'Complete: “Nice to ___ you.”',options:['meet','know','have'],answer:'meet',explanation:'Nice to meet you significa “Prazer em conhecer você”.'},
    {kind:'order',prompt:'Monte a pergunta: “O que você faz?”',tokens:['you','do?','What','do'],answer:'What do you do?',explanation:'What do you do? é uma pergunta comum sobre o trabalho de alguém.'},
  ]},
  {id:'everyday',title:'Fale da sua rotina',subtitle:'Conte como é um dia comum e fale da família.',minutes:8,focus:'personal',level:'A1',phrases:[
    {id:'day-usually',english:'I usually wake up at six.',portuguese:'Eu geralmente acordo às seis.',tip:'Usually significa geralmente. A posição comum é antes do verbo principal.'},
    {id:'day-son',english:'I have a son.',portuguese:'Eu tenho um filho.',tip:'Have significa ter. A mesma palavra também aparece em have breakfast: tomar café da manhã.'},
    {id:'day-free',english:'What do you like to do in your free time?',portuguese:'O que você gosta de fazer no tempo livre?',tip:'Free time é tempo livre.'},
    {id:'day-like',english:'I like spending time with my family.',portuguese:'Eu gosto de passar tempo com a minha família.',tip:'Depois de like, o verbo com -ing é muito comum: like spending.'},
  ],question:'Como dizer “Eu tenho um filho”?',options:['I am a son.','I have a son.','I make a son.'],answer:1,explanation:'I have a son = Eu tenho um filho.',activities:[
    {kind:'complete',prompt:'Complete: “I usually ___ up at six.”',options:['wake','wakes','waking'],answer:'wake',explanation:'Com I, use wake: I usually wake up.'},
    {kind:'order',prompt:'Monte a pergunta sobre o tempo livre.',tokens:['your','time?','What','do','you','like','to','do','in','free'],answer:'What do you like to do in your free time?',explanation:'What do you like to do in your free time? = O que você gosta de fazer no tempo livre?'},
  ]},
  {id:'work-routine',title:'Explique seu trabalho',subtitle:'Fale da escala e das atividades a bordo.',minutes:9,focus:'work',level:'A2',phrases:[
    {id:'work-platform',english:'I work on an oil platform.',portuguese:'Eu trabalho em uma plataforma de petróleo.',tip:'Use on com plataformas e embarcações: on a platform, on a ship.'},
    {id:'work-shift',english:'I work a fourteen-on, twenty-one-off rotation.',portuguese:'Eu trabalho em uma escala de quatorze por vinte e um.',tip:'On são os dias de trabalho; off são os dias de folga.'},
    {id:'work-team',english:'I work with a great team.',portuguese:'Eu trabalho com uma ótima equipe.',tip:'With significa com.'},
    {id:'work-task',english:'I am responsible for safety.',portuguese:'Eu sou responsável pela segurança.',tip:'Responsible for é responsável por.'},
  ],question:'Qual frase diz “Eu trabalho em uma plataforma”?',options:['I work on an oil platform.','I work in an office.','I work with a platform.'],answer:0,explanation:'I work on an oil platform = Eu trabalho em uma plataforma de petróleo.',activities:[
    {kind:'complete',prompt:'Complete: “I work ___ an oil platform.”',options:['on','at','by'],answer:'on',explanation:'Use on com plataformas e embarcações: on a platform, on a ship.'},
    {kind:'order',prompt:'Monte a frase: “Sou responsável pela segurança.”',tokens:['for',"I'm",'safety.','responsible'],answer:"I'm responsible for safety.",explanation:'Responsible for significa “responsável por”.'},
  ]},
  {id:'clarify',title:'Peça para repetir ou explicar',subtitle:'Resolva situações comuns quando não entender algo.',minutes:7,focus:'both',level:'A2',phrases:[
    {id:'clarify-repeat',english:'Could you repeat that, please?',portuguese:'Você poderia repetir, por favor?',tip:'Could you é uma forma educada de fazer um pedido.'},
    {id:'clarify-slower',english:'Could you speak more slowly?',portuguese:'Você poderia falar mais devagar?',tip:'More slowly significa mais devagar.'},
    {id:'clarify-understand',english:"I didn't understand.",portuguese:'Eu não entendi.',tip:"Didn't é a forma curta de did not; use com o verbo na forma simples."},
    {id:'clarify-mean',english:'What does this mean?',portuguese:'O que isso significa?',tip:'Mean significa significar.'},
  ],question:'Como pedir com educação para alguém repetir?',options:['Say that again now.','Could you repeat that, please?','I repeat you.'],answer:1,explanation:'Could you repeat that, please? é um pedido educado.',activities:[
    {kind:'complete',prompt:'Complete: “Could you speak more ___?”',options:['slowly','slow','slower'],answer:'slowly',explanation:'Slowly é o advérbio usado para dizer “devagar”.'},
    {kind:'order',prompt:'Monte a pergunta: “O que isso significa?”',tokens:['mean?','does','this','What'],answer:'What does this mean?',explanation:'What does this mean? pergunta o significado de algo.'},
  ]},
  {id:'meeting-update',title:'Dê uma atualização no trabalho',subtitle:'Informe o que está acontecendo e o próximo passo.',minutes:9,focus:'both',level:'B1',phrases:[
    {id:'meeting-working',english:"I'm working on it.",portuguese:'Estou trabalhando nisso.',tip:'O presente contínuo usa am/is/are + verbo com -ing.'},
    {id:'meeting-finished',english:"I've finished the inspection.",portuguese:'Terminei a inspeção.',tip:"I've finished é o presente perfeito de finish, usado para uma ação concluída com relevância agora."},
    {id:'meeting-next',english:'The next step is to check the equipment.',portuguese:'O próximo passo é verificar o equipamento.',tip:'The next step is... ajuda a organizar uma explicação.'},
    {id:'meeting-confirm',english:'I will send an update this afternoon.',portuguese:'Vou enviar uma atualização hoje à tarde.',tip:'Will + verbo expressa uma decisão ou previsão futura.'},
  ],question:'Como dizer “O próximo passo é verificar o equipamento”?',options:['The next step is to check the equipment.','The next step checked the equipment.','The equipment is the next step.'],answer:0,explanation:'The next step is to check the equipment = O próximo passo é verificar o equipamento.',activities:[
    {kind:'complete',prompt:'Complete: “I’ve ___ the inspection.”',options:['finished','finish','finishing'],answer:'finished',explanation:'Depois de have/has, use o particípio: I’ve finished.'},
    {kind:'order',prompt:'Monte a atualização: “Vou enviar uma atualização hoje à tarde.”',tokens:['afternoon.','send','I','an','will','update','this'],answer:'I will send an update this afternoon.',explanation:'Will + verbo expressa uma ação futura.'},
  ]},
  {id:'travel',title:'Desenrole-se em uma viagem',subtitle:'Peça informação e confirme seu destino.',minutes:8,focus:'personal',level:'A1',phrases:[
    {id:'travel-where',english:'Where is the nearest bus stop?',portuguese:'Onde fica o ponto de ônibus mais próximo?',tip:'Nearest significa mais próximo.'},
    {id:'travel-ticket',english:'I have a reservation.',portuguese:'Eu tenho uma reserva.',tip:'Reservation pode ser reserva de hotel, restaurante ou serviço.'},
    {id:'travel-help',english:'Could you help me, please?',portuguese:'Você poderia me ajudar, por favor?',tip:'Uma frase útil para começar um pedido de ajuda.'},
    {id:'travel-check',english:'Is this the right way to the airport?',portuguese:'Este é o caminho certo para o aeroporto?',tip:'The right way significa o caminho certo.'},
  ],question:'Como dizer “Você poderia me ajudar, por favor”?',options:['Could you help me, please?','Can I help you?','Where can I help?'],answer:0,explanation:'Could you help me, please? = Você poderia me ajudar, por favor.',activities:[
    {kind:'complete',prompt:'Complete: “I have a ___.”',options:['reservation','reserve','reserved'],answer:'reservation',explanation:'Reservation é o substantivo “reserva”.'},
    {kind:'order',prompt:'Monte a pergunta: “Este é o caminho certo para o aeroporto?”',tokens:['the','way','Is','to','airport?','this','right','the'],answer:'Is this the right way to the airport?',explanation:'Is this the right way to…? serve para confirmar se este é o caminho certo.'},
  ]},
  {id:'opinions-solutions',title:'Apresente uma opinião e uma solução',subtitle:'Converse sobre situações do dia a dia e proponha próximos passos no trabalho.',minutes:11,focus:'both',level:'B2',phrases:[
    {id:'b2-perspective',english:'From my perspective, we should review the schedule.',portuguese:'Na minha opinião, deveríamos revisar a escala.',tip:'From my perspective introduz uma opinião de forma clara e profissional.'},
    {id:'b2-point',english:'I see your point, but there may be another option.',portuguese:'Entendo seu ponto, mas talvez exista outra opção.',tip:'I see your point reconhece a opinião da outra pessoa antes de discordar.'},
    {id:'b2-unless',english:'We can finish today unless something unexpected happens.',portuguese:'Podemos terminar hoje, a menos que aconteça algo inesperado.',tip:'Unless significa “a menos que” e apresenta uma condição.'},
    {id:'b2-recommend',english:'I would recommend checking the figures first.',portuguese:'Eu recomendaria conferir os números primeiro.',tip:'Would recommend suaviza uma sugestão e soa natural em conversas profissionais.'},
  ],question:'Qual expressão apresenta uma opinião?',options:['From my perspective...','It happened yesterday.','Turn left at the corner.'],answer:0,explanation:'From my perspective introduz o ponto de vista de quem fala.',activities:[
    {kind:'complete',prompt:'Complete: “I see your point, ___ there may be another option.”',options:['but','because','unless'],answer:'but',explanation:'But conecta uma concordância parcial a uma ressalva.'},
    {kind:'order',prompt:'Monte uma sugestão profissional.',tokens:['checking','recommend','I','first.','would','the','figures'],answer:'I would recommend checking the figures first.',explanation:'Would recommend + verbo com -ing é uma forma natural de sugerir uma ação.'},
  ]},
  {id:'present-ideas',title:'Apresente uma ideia com clareza',subtitle:'Organize uma explicação, destaque evidências e responda a perguntas.',minutes:12,focus:'both',level:'C1',phrases:[
    {id:'c1-overview',english:'I’ll begin with a brief overview of the issue.',portuguese:'Vou começar com uma breve visão geral do problema.',tip:'Brief overview prepara quem ouve para uma apresentação organizada.'},
    {id:'c1-evidence',english:'The evidence suggests that we need a different approach.',portuguese:'As evidências sugerem que precisamos de outra abordagem.',tip:'Suggests mantém a afirmação cuidadosa quando os dados indicam uma conclusão.'},
    {id:'c1-nevertheless',english:'The plan is ambitious; nevertheless, it is achievable.',portuguese:'O plano é ambicioso; ainda assim, é viável.',tip:'Nevertheless expressa contraste em registro formal.'},
    {id:'c1-clarify',english:'Let me clarify what I mean by that.',portuguese:'Deixe-me esclarecer o que quero dizer com isso.',tip:'Use para reformular uma ideia e evitar ambiguidades.'},
  ],question:'Qual frase introduz uma conclusão com cautela?',options:['The evidence suggests that we need a different approach.','It is definitely perfect.','I have no idea what happened.'],answer:0,explanation:'Suggests indica uma conclusão sustentada por evidências sem tratá-la como certeza absoluta.',activities:[
    {kind:'complete',prompt:'Complete: “The plan is ambitious; ___, it is achievable.”',options:['nevertheless','since','meanwhile'],answer:'nevertheless',explanation:'Nevertheless marca contraste: apesar disso, o plano é viável.'},
    {kind:'order',prompt:'Monte a frase para esclarecer uma ideia.',tokens:['what','clarify','by','mean','that.','Let','I','me'],answer:'Let me clarify what I mean by that.',explanation:'Let me clarify é uma maneira natural de introduzir um esclarecimento.'},
  ]},
  {id:'nuance-precision',title:'Use nuances e precisão',subtitle:'Ajuste o tom, reconheça ressalvas e expresse diferenças sutis.',minutes:13,focus:'both',level:'C2',phrases:[
    {id:'c2-qualified',english:'That interpretation is plausible, though not entirely conclusive.',portuguese:'Essa interpretação é plausível, embora não seja totalmente conclusiva.',tip:'Though not entirely conclusive acrescenta uma ressalva sem descartar a interpretação.'},
    {id:'c2-subtle',english:'There is a subtle distinction between being direct and being dismissive.',portuguese:'Há uma diferença sutil entre ser direto e ser desdenhoso.',tip:'Subtle distinction descreve uma diferença pequena, mas relevante.'},
    {id:'c2-tentative',english:'I would be inclined to interpret the result more cautiously.',portuguese:'Eu tenderia a interpretar o resultado com mais cautela.',tip:'Would be inclined to expressa uma posição ponderada, sem soar categórica.'},
    {id:'c2-context',english:'The wording may be appropriate in context, but it could sound abrupt elsewhere.',portuguese:'A formulação pode ser adequada nesse contexto, mas pode soar brusca em outro.',tip:'Abrupt descreve uma fala ou mensagem que parece repentina ou pouco cordial.'},
  ],question:'Qual frase expressa uma ressalva cuidadosa?',options:['That interpretation is plausible, though not entirely conclusive.','That is wrong in every possible way.','I agree with everything.'],answer:0,explanation:'Though not entirely conclusive reconhece limites sem rejeitar a ideia.',activities:[
    {kind:'complete',prompt:'Complete: “I would be ___ to interpret the result more cautiously.”',options:['inclined','incline','including'],answer:'inclined',explanation:'Would be inclined to significa “tenderia a”.'},
    {kind:'order',prompt:'Monte uma frase que compare nuances.',tokens:['distinction','direct','a','There','being','is','between','subtle','and','dismissive.','being'],answer:'There is a subtle distinction between being direct and being dismissive.',explanation:'Subtle distinction nomeia uma diferença pequena, mas significativa.'},
  ]},
];


const validDate=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(`${value}T12:00:00Z`))&&new Date(`${value}T12:00:00Z`).toISOString().slice(0,10)===value;
export function normalizeEnglishStudy(value:unknown):EnglishStudy{
  if(!value||typeof value!=='object')return structuredClone(emptyEnglishStudy);
  const raw=value as Record<string,unknown>,lessonIds=new Set(englishLessons.map(item=>item.id)),phraseIds=new Set(englishLessons.flatMap(item=>item.phrases.map(phrase=>phrase.id)));
  const list=(input:unknown,valid:Set<string>)=>Array.isArray(input)?[...new Set(input.filter((item):item is string=>typeof item==='string'&&valid.has(item)))]:[];
  const legacyLevel=raw.level==='new'?'A1':raw.level==='basic'?'A2':raw.level;
  const level=CEFR_LEVELS.some(item=>item.id===legacyLevel)?legacyLevel as EnglishLevel:'A1';
  const skillStats={...emptyEnglishStudy.skillStats};
  if(raw.skillStats&&typeof raw.skillStats==='object')for(const key of Object.keys(skillStats) as EnglishSkill[]){const item=(raw.skillStats as Record<string,unknown>)[key];if(item&&typeof item==='object'){const value=item as Record<string,unknown>;skillStats[key]={attempts:Number.isFinite(value.attempts)?Math.max(0,Math.floor(value.attempts as number)):0,scoreTotal:Number.isFinite(value.scoreTotal)?Math.max(0,Math.min(10000,value.scoreTotal as number)):0,bestScore:Number.isFinite(value.bestScore)?Math.max(0,Math.min(100,value.bestScore as number)):0};}}
  const examResults:EnglishStudy['examResults']={};
  if(raw.examResults&&typeof raw.examResults==='object')for(const item of CEFR_LEVELS){const value=(raw.examResults as Record<string,unknown>)[item.id];if(value&&typeof value==='object'){const result=value as Record<string,unknown>;examResults[item.id]={attempts:Number.isFinite(result.attempts)?Math.max(0,Math.floor(result.attempts as number)):0,lastScore:Number.isFinite(result.lastScore)?Math.max(0,Math.min(100,result.lastScore as number)):0,bestScore:Number.isFinite(result.bestScore)?Math.max(0,Math.min(100,result.bestScore as number)):0,passed:result.passed===true};}}
  return {started:raw.started===true,focus:raw.focus==='personal'||raw.focus==='work'?raw.focus:'both',level,dailyMinutes:raw.dailyMinutes===5||raw.dailyMinutes===15?raw.dailyMinutes:10,completedLessonIds:list(raw.completedLessonIds,lessonIds),knownPhraseIds:list(raw.knownPhraseIds,phraseIds),studyDates:Array.isArray(raw.studyDates)?[...new Set(raw.studyDates.filter(validDate))].sort():[],skillStats,examResults};
}
export function todayEnglishDate(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function completeEnglishLesson(state:EnglishStudy,lessonId:string,date=todayEnglishDate()):EnglishStudy{
  if(!englishLessons.some(item=>item.id===lessonId))return state;
  return {...state,completedLessonIds:[...new Set([...state.completedLessonIds,lessonId])],studyDates:[...new Set([...state.studyDates,date])].sort()};
}
export function recordEnglishExam(state:EnglishStudy,level:EnglishLevel,scores:Record<EnglishSkill,number>,date=todayEnglishDate()):EnglishStudy{
  const skillStats={...state.skillStats};
  for(const skill of Object.keys(skillStats) as EnglishSkill[]){const score=Math.max(0,Math.min(100,Math.round(scores[skill]||0))),current=skillStats[skill];skillStats[skill]={attempts:current.attempts+1,scoreTotal:current.scoreTotal+score,bestScore:Math.max(current.bestScore,score)};}
  const total=Math.round((scores.reading+scores.listening+scores.writing+scores.speaking)/4),previous=state.examResults[level];
  return {...state,skillStats,examResults:{...state.examResults,[level]:{attempts:(previous?.attempts||0)+1,lastScore:total,bestScore:Math.max(previous?.bestScore||0,total),passed:Boolean(previous?.passed||total>=70)}},studyDates:[...new Set([...state.studyDates,date])].sort()};
}
export function englishCourseProgress(lessons:EnglishLesson[],startingLevel:EnglishLevel,completedLessonIds:string[],examResults:EnglishStudy['examResults']={}){
  const completed=new Set(completedLessonIds),firstLevel=cefrLevelIndex(startingLevel);
  const courseLessons=lessons.filter(lesson=>cefrLevelIndex(lesson.level)>=firstLevel);
  const groups=CEFR_LEVELS.slice(firstLevel).map(level=>({level,lessons:courseLessons.filter(lesson=>lesson.level===level.id)})).filter(group=>group.lessons.length>0);
  const passed=(level:EnglishLevel)=>examResults[level]?.passed===true;
  const currentGroup=groups.find(group=>!group.lessons.every(lesson=>completed.has(lesson.id))||!passed(group.level.id));
  const unlockedLevels=new Set(groups.slice(0,currentGroup?groups.indexOf(currentGroup)+1:groups.length).map(group=>group.level.id));
  const currentLessonsDone=Boolean(currentGroup?.lessons.every(lesson=>completed.has(lesson.id)));
  return {courseLessons,groups,completedCount:courseLessons.filter(lesson=>completed.has(lesson.id)).length,currentLevel:currentGroup?.level.id??null,unlockedLevels,nextLesson:currentGroup?.lessons.find(lesson=>!completed.has(lesson.id)),examLevel:currentLessonsDone?currentGroup?.level.id:null,passed};
}
export function englishStreak(studyDates:string[],today=todayEnglishDate()):number{
  const dates=new Set(studyDates);let cursor=new Date(`${today}T12:00:00Z`);if(!dates.has(today))cursor.setUTCDate(cursor.getUTCDate()-1);let streak=0;
  while(dates.has(cursor.toISOString().slice(0,10))&&streak<365){streak++;cursor.setUTCDate(cursor.getUTCDate()-1);}return streak;
}
