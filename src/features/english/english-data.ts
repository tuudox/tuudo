export type EnglishFocus='both'|'personal'|'work';
export type EnglishLevel='new'|'basic';
export type EnglishStudy={started:boolean;focus:EnglishFocus;level:EnglishLevel;dailyMinutes:5|10|15;completedLessonIds:string[];knownPhraseIds:string[];studyDates:string[]};
export type EnglishPhrase={id:string;english:string;portuguese:string;tip:string};
export type EnglishLesson={id:string;title:string;subtitle:string;minutes:number;focus:Exclude<EnglishFocus,'both'>|'both';level:EnglishLevel;phrases:EnglishPhrase[];question:string;options:string[];answer:number;explanation:string};

export const emptyEnglishStudy:EnglishStudy={started:false,focus:'both',level:'new',dailyMinutes:10,completedLessonIds:[],knownPhraseIds:[],studyDates:[]};

export const englishLessons:EnglishLesson[]=[
  {id:'introductions',title:'Apresente-se em inglês',subtitle:'Conheça alguém e conte o que você faz.',minutes:8,focus:'both',level:'new',phrases:[
    {id:'intro-hi',english:"Hi, I'm Marcio.",portuguese:'Oi, eu sou o Marcio.',tip:"I'm é a forma curta de I am: eu sou ou estou."},
    {id:'intro-work',english:'I work offshore.',portuguese:'Eu trabalho embarcado.',tip:'Offshore descreve o trabalho realizado no mar, longe da costa.'},
    {id:'intro-what',english:'What do you do?',portuguese:'O que você faz?',tip:'Uma forma comum de perguntar sobre o trabalho de alguém.'},
    {id:'intro-meet',english:'Nice to meet you.',portuguese:'Prazer em conhecer você.',tip:'Use ao conhecer uma pessoa pela primeira vez.'},
  ],question:'Como dizer “Eu trabalho embarcado”?',options:['I work offshore.','I live offshore.','I like the ocean.'],answer:0,explanation:'I work offshore = Eu trabalho embarcado.'},
  {id:'everyday',title:'Fale da sua rotina',subtitle:'Conte como é um dia comum e fale da família.',minutes:8,focus:'personal',level:'new',phrases:[
    {id:'day-usually',english:'I usually wake up at six.',portuguese:'Eu geralmente acordo às seis.',tip:'Usually significa geralmente. A posição comum é antes do verbo principal.'},
    {id:'day-son',english:'I have a son.',portuguese:'Eu tenho um filho.',tip:'Have significa ter. A mesma palavra também aparece em have breakfast: tomar café da manhã.'},
    {id:'day-free',english:'What do you like to do in your free time?',portuguese:'O que você gosta de fazer no tempo livre?',tip:'Free time é tempo livre.'},
    {id:'day-like',english:'I like spending time with my family.',portuguese:'Eu gosto de passar tempo com a minha família.',tip:'Depois de like, o verbo com -ing é muito comum: like spending.'},
  ],question:'Como dizer “Eu tenho um filho”?',options:['I am a son.','I have a son.','I make a son.'],answer:1,explanation:'I have a son = Eu tenho um filho.'},
  {id:'work-routine',title:'Explique seu trabalho',subtitle:'Fale da escala e das atividades a bordo.',minutes:9,focus:'work',level:'new',phrases:[
    {id:'work-platform',english:'I work on an oil platform.',portuguese:'Eu trabalho em uma plataforma de petróleo.',tip:'Use on com plataformas e embarcações: on a platform, on a ship.'},
    {id:'work-shift',english:'I work a fourteen-on, twenty-one-off rotation.',portuguese:'Eu trabalho em uma escala de quatorze por vinte e um.',tip:'On são os dias de trabalho; off são os dias de folga.'},
    {id:'work-team',english:'I work with a great team.',portuguese:'Eu trabalho com uma ótima equipe.',tip:'With significa com.'},
    {id:'work-task',english:'I am responsible for safety.',portuguese:'Eu sou responsável pela segurança.',tip:'Responsible for é responsável por.'},
  ],question:'Qual frase diz “Eu trabalho em uma plataforma”?',options:['I work on an oil platform.','I work in an office.','I work with a platform.'],answer:0,explanation:'I work on an oil platform = Eu trabalho em uma plataforma de petróleo.'},
  {id:'clarify',title:'Peça para repetir ou explicar',subtitle:'Resolva situações comuns quando não entender algo.',minutes:7,focus:'work',level:'new',phrases:[
    {id:'clarify-repeat',english:'Could you repeat that, please?',portuguese:'Você poderia repetir, por favor?',tip:'Could you é uma forma educada de fazer um pedido.'},
    {id:'clarify-slower',english:'Could you speak more slowly?',portuguese:'Você poderia falar mais devagar?',tip:'More slowly significa mais devagar.'},
    {id:'clarify-understand',english:"I didn't understand.",portuguese:'Eu não entendi.',tip:"Didn't é a forma curta de did not; use com o verbo na forma simples."},
    {id:'clarify-mean',english:'What does this mean?',portuguese:'O que isso significa?',tip:'Mean significa significar.'},
  ],question:'Como pedir com educação para alguém repetir?',options:['Say that again now.','Could you repeat that, please?','I repeat you.'],answer:1,explanation:'Could you repeat that, please? é um pedido educado.'},
  {id:'meeting-update',title:'Dê uma atualização no trabalho',subtitle:'Informe o que está acontecendo e o próximo passo.',minutes:9,focus:'work',level:'basic',phrases:[
    {id:'meeting-working',english:"I'm working on it.",portuguese:'Estou trabalhando nisso.',tip:'O presente contínuo usa am/is/are + verbo com -ing.'},
    {id:'meeting-finished',english:"I've finished the inspection.",portuguese:'Terminei a inspeção.',tip:"I've finished é o presente perfeito de finish, usado para uma ação concluída com relevância agora."},
    {id:'meeting-next',english:'The next step is to check the equipment.',portuguese:'O próximo passo é verificar o equipamento.',tip:'The next step is... ajuda a organizar uma explicação.'},
    {id:'meeting-confirm',english:'I will send an update this afternoon.',portuguese:'Vou enviar uma atualização hoje à tarde.',tip:'Will + verbo expressa uma decisão ou previsão futura.'},
  ],question:'Como dizer “O próximo passo é verificar o equipamento”?',options:['The next step is to check the equipment.','The next step checked the equipment.','The equipment is the next step.'],answer:0,explanation:'The next step is to check the equipment = O próximo passo é verificar o equipamento.'},
  {id:'travel',title:'Desenrole-se em uma viagem',subtitle:'Peça informação e confirme seu destino.',minutes:8,focus:'personal',level:'new',phrases:[
    {id:'travel-where',english:'Where is the nearest bus stop?',portuguese:'Onde fica o ponto de ônibus mais próximo?',tip:'Nearest significa mais próximo.'},
    {id:'travel-ticket',english:'I have a reservation.',portuguese:'Eu tenho uma reserva.',tip:'Reservation pode ser reserva de hotel, restaurante ou serviço.'},
    {id:'travel-help',english:'Could you help me, please?',portuguese:'Você poderia me ajudar, por favor?',tip:'Uma frase útil para começar um pedido de ajuda.'},
    {id:'travel-check',english:'Is this the right way to the airport?',portuguese:'Este é o caminho certo para o aeroporto?',tip:'The right way significa o caminho certo.'},
  ],question:'Como dizer “Você poderia me ajudar, por favor”?',options:['Could you help me, please?','Can I help you?','Where can I help?'],answer:0,explanation:'Could you help me, please? = Você poderia me ajudar, por favor.'},
];

const validDate=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(`${value}T12:00:00Z`))&&new Date(`${value}T12:00:00Z`).toISOString().slice(0,10)===value;
export function normalizeEnglishStudy(value:unknown):EnglishStudy{
  if(!value||typeof value!=='object')return structuredClone(emptyEnglishStudy);
  const raw=value as Record<string,unknown>,lessonIds=new Set(englishLessons.map(item=>item.id)),phraseIds=new Set(englishLessons.flatMap(item=>item.phrases.map(phrase=>phrase.id)));
  const list=(input:unknown,valid:Set<string>)=>Array.isArray(input)?[...new Set(input.filter((item):item is string=>typeof item==='string'&&valid.has(item)))]:[];
  return {started:raw.started===true,focus:raw.focus==='personal'||raw.focus==='work'?raw.focus:'both',level:raw.level==='basic'?'basic':'new',dailyMinutes:raw.dailyMinutes===5||raw.dailyMinutes===15?raw.dailyMinutes:10,completedLessonIds:list(raw.completedLessonIds,lessonIds),knownPhraseIds:list(raw.knownPhraseIds,phraseIds),studyDates:Array.isArray(raw.studyDates)?[...new Set(raw.studyDates.filter(validDate))].sort():[]};
}
export function todayEnglishDate(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function completeEnglishLesson(state:EnglishStudy,lessonId:string,date=todayEnglishDate()):EnglishStudy{
  if(!englishLessons.some(item=>item.id===lessonId))return state;
  return {...state,completedLessonIds:[...new Set([...state.completedLessonIds,lessonId])],studyDates:[...new Set([...state.studyDates,date])].sort()};
}
export function englishStreak(studyDates:string[],today=todayEnglishDate()):number{
  const dates=new Set(studyDates);let cursor=new Date(`${today}T12:00:00Z`);if(!dates.has(today))cursor.setUTCDate(cursor.getUTCDate()-1);let streak=0;
  while(dates.has(cursor.toISOString().slice(0,10))&&streak<365){streak++;cursor.setUTCDate(cursor.getUTCDate()-1);}return streak;
}
