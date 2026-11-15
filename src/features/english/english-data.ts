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
  {id:'daily-plans',title:'Fale sobre planos próximos',subtitle:'Combine horários e conte o que pretende fazer.',minutes:8,focus:'personal',level:'A2',phrases:[
    {id:'a2-plan-going',english:"I'm going to visit my family this weekend.",portuguese:'Vou visitar minha família neste fim de semana.',tip:'Going to é comum para falar de planos já pensados.'},
    {id:'a2-plan-available',english:'Are you available on Saturday?',portuguese:'Você está disponível no sábado?',tip:'Available significa disponível ou livre.'},
    {id:'a2-plan-time',english:'What time should we meet?',portuguese:'A que horas devemos nos encontrar?',tip:'Should ajuda a sugerir ou combinar algo.'},
    {id:'a2-plan-change',english:'Could we meet a little later?',portuguese:'Poderíamos nos encontrar um pouco mais tarde?',tip:'Could we é uma forma gentil de propor uma mudança.'},
  ],question:'Qual frase pergunta se alguém está livre no sábado?',options:['Are you available on Saturday?','Do you work Saturday yesterday?','You available Saturday?'],answer:0,explanation:'Are you available on Saturday? é uma pergunta natural sobre disponibilidade.',activities:[
    {kind:'complete',prompt:'Complete: “I’m ___ to visit my family this weekend.”',options:['going','go','went'],answer:'going',explanation:'Use am/is/are going to + verbo para um plano.'},
    {kind:'order',prompt:'Combine um horário.',tokens:['time','we','What','meet?','should'],answer:'What time should we meet?',explanation:'Em perguntas com should, o sujeito vem depois de should.'},
  ]},
  {id:'b1-explain-delay',title:'Explique um atraso com clareza',subtitle:'Conte o que aconteceu, o impacto e a próxima ação.',minutes:10,focus:'work',level:'B1',phrases:[
    {id:'b1-delay-cause',english:'The delivery was delayed because of bad weather.',portuguese:'A entrega atrasou por causa do mau tempo.',tip:'Because of vem antes de um substantivo ou grupo nominal.'},
    {id:'b1-delay-impact',english:'This may affect the inspection schedule.',portuguese:'Isso pode afetar o cronograma da inspeção.',tip:'May indica possibilidade, sem afirmar que algo certamente acontecerá.'},
    {id:'b1-delay-action',english:'We have arranged an alternative.',portuguese:'Organizamos uma alternativa.',tip:'Have arranged conecta a ação concluída à situação atual.'},
    {id:'b1-delay-update',english:'I will let you know as soon as I have an update.',portuguese:'Avisarei assim que tiver uma atualização.',tip:'As soon as introduz o momento em que a ação acontecerá.'},
  ],question:'Qual expressão apresenta a causa do atraso?',options:['because of bad weather','as soon as possible','in my opinion'],answer:0,explanation:'Because of bad weather significa “por causa do mau tempo”.',activities:[
    {kind:'complete',prompt:'Complete: “This ___ affect the inspection schedule.”',options:['may','must to','did'],answer:'may',explanation:'May expressa uma possibilidade.'},
    {kind:'order',prompt:'Organize uma atualização.',tokens:['know','as','I','update.','soon','have','an','you','let','I','will'],answer:'I will let you know as soon as I have an update.',explanation:'As soon as I have an update marca quando a pessoa será avisada.'},
  ]},
  {id:'b1-personal-experience',title:'Conte uma experiência marcante',subtitle:'Relate uma experiência e explique o que aprendeu.',minutes:10,focus:'personal',level:'B1',phrases:[
    {id:'b1-exp-ever',english:'Have you ever travelled abroad?',portuguese:'Você já viajou para o exterior?',tip:'Have you ever pergunta se algo já aconteceu alguma vez na vida.'},
    {id:'b1-exp-first',english:'It was my first time travelling alone.',portuguese:'Foi minha primeira vez viajando sozinho.',tip:'It was my first time descreve uma experiência passada.'},
    {id:'b1-exp-learned',english:'I learned to be more independent.',portuguese:'Aprendi a ser mais independente.',tip:'Learned to é seguido de um verbo: aprendi a fazer algo.'},
    {id:'b1-exp-again',english:'I would definitely do it again.',portuguese:'Com certeza faria isso de novo.',tip:'Would descreve uma intenção ou hipótese.'},
  ],question:'Qual pergunta significa “Você já viajou para o exterior?”',options:['Have you ever travelled abroad?','Did you ever travel tomorrow?','Have you travel abroad?'],answer:0,explanation:'Have you ever + particípio pergunta sobre uma experiência de vida.',activities:[
    {kind:'complete',prompt:'Complete: “It was my first time ___ alone.”',options:['travelling','travel','travelled'],answer:'travelling',explanation:'Depois de time, use o verbo com -ing nesta estrutura.'},
    {kind:'order',prompt:'Conte o que faria novamente.',tokens:['definitely','do','I','again.','would','it'],answer:'I would definitely do it again.',explanation:'Would + verbo expressa o que você faria.'},
  ]},
  {id:'b2-negotiate-priorities',title:'Negocie prioridades e prazos',subtitle:'Explique restrições e proponha um acordo profissional.',minutes:11,focus:'work',level:'B2',phrases:[
    {id:'b2-priority-capacity',english:'Given our current workload, we may need to adjust the deadline.',portuguese:'Considerando nossa carga atual, talvez precisemos ajustar o prazo.',tip:'Given introduz uma condição ou contexto relevante.'},
    {id:'b2-priority-rather',english:'I would rather prioritize safety over speed.',portuguese:'Eu preferiria priorizar a segurança em vez da rapidez.',tip:'Would rather + verbo expressa preferência.'},
    {id:'b2-priority-unless',english:'We can deliver on Friday, provided that the parts arrive today.',portuguese:'Podemos entregar na sexta, desde que as peças cheguem hoje.',tip:'Provided that introduz uma condição necessária.'},
    {id:'b2-priority-compromise',english:'Would an extra day be a reasonable compromise?',portuguese:'Um dia a mais seria um acordo razoável?',tip:'Compromise é uma solução acordada entre interesses diferentes.'},
  ],question:'Qual frase apresenta uma condição para a entrega?',options:['provided that the parts arrive today','over speed','an extra day'],answer:0,explanation:'Provided that significa “desde que” e introduz uma condição.',activities:[
    {kind:'complete',prompt:'Complete: “We may need to ___ the deadline.”',options:['adjust','adjusting','adjusted'],answer:'adjust',explanation:'Depois de need to, use o verbo na forma básica.'},
    {kind:'order',prompt:'Proponha um acordo.',tokens:['a','be','Would','compromise?','day','reasonable','extra'],answer:'Would an extra day be a reasonable compromise?',explanation:'Would inicia a pergunta; o sujeito vem antes de be.'},
  ]},
  {id:'b2-handle-feedback',title:'Responda a feedback profissional',subtitle:'Reconheça uma crítica e explique como vai agir.',minutes:11,focus:'work',level:'B2',phrases:[
    {id:'b2-feedback-appreciate',english:'I appreciate you bringing this to my attention.',portuguese:'Agradeço por chamar minha atenção para isso.',tip:'I appreciate reconhece uma contribuição de forma profissional.'},
    {id:'b2-feedback-point',english:'That is a fair point, and I can see how it affected the team.',portuguese:'É um ponto válido, e entendo como isso afetou a equipe.',tip:'Fair point reconhece que a observação é razoável.'},
    {id:'b2-feedback-action',english:'I will make sure to clarify the process next time.',portuguese:'Vou me certificar de esclarecer o processo na próxima vez.',tip:'Make sure to enfatiza que uma ação será tomada.'},
    {id:'b2-feedback-follow',english:'Could we follow up after the next review?',portuguese:'Podemos retomar o assunto depois da próxima revisão?',tip:'Follow up significa acompanhar ou retomar um assunto.'},
  ],question:'Qual frase agradece uma observação recebida?',options:['I appreciate you bringing this to my attention.','I am bringing your attention.','I appreciate to bring this.'],answer:0,explanation:'I appreciate you bringing this to my attention é uma forma natural de agradecer.',activities:[
    {kind:'complete',prompt:'Complete: “I will make sure ___ clarify the process.”',options:['to','for','that'],answer:'to',explanation:'Make sure to é seguido pelo verbo na forma básica.'},
    {kind:'order',prompt:'Combine uma conversa de acompanhamento.',tokens:['we','after','Could','review?','up','the','next','follow'],answer:'Could we follow up after the next review?',explanation:'Follow up é um phrasal verb que significa acompanhar ou retomar.'},
  ]},
  {id:'c1-executive-summary',title:'Faça um resumo executivo',subtitle:'Sintetize dados, implicações e recomendação para uma decisão.',minutes:12,focus:'work',level:'C1',phrases:[
    {id:'c1-summary-findings',english:'The findings point to a consistent improvement in response times.',portuguese:'Os resultados apontam para uma melhora consistente nos tempos de resposta.',tip:'Point to apresenta evidências que sugerem uma conclusão.'},
    {id:'c1-summary-caveat',english:'That said, the sample remains too small to draw firm conclusions.',portuguese:'Ainda assim, a amostra continua pequena demais para conclusões definitivas.',tip:'That said introduz uma ressalva ao argumento anterior.'},
    {id:'c1-summary-implication',english:'This is likely to have a measurable impact on operating costs.',portuguese:'É provável que isso tenha impacto mensurável nos custos operacionais.',tip:'Likely to expressa probabilidade; measurable significa mensurável.'},
    {id:'c1-summary-recommend',english:'I would therefore recommend a further trial before wider adoption.',portuguese:'Por isso, eu recomendaria um novo teste antes de uma adoção mais ampla.',tip:'Therefore liga a evidência à recomendação.'},
  ],question:'Qual frase reconhece uma limitação dos dados?',options:['The sample remains too small to draw firm conclusions.','The results prove everything beyond doubt.','The sample has no relevance.'],answer:0,explanation:'A frase informa que a amostra é pequena demais para uma conclusão firme.',activities:[
    {kind:'complete',prompt:'Complete: “The findings ___ to a consistent improvement.”',options:['point','points','pointing'],answer:'point',explanation:'Findings é plural, então o verbo fica sem -s.'},
    {kind:'order',prompt:'Conclua com uma recomendação ponderada.',tokens:['recommend','a','I','trial','would','further','therefore','adoption.','before','wider'],answer:'I would therefore recommend a further trial before wider adoption.',explanation:'Therefore conecta o resumo à recomendação final.'},
  ]},
  {id:'c1-diplomatic-disagreement',title:'Discorde com diplomacia',subtitle:'Questione uma proposta sem interromper a colaboração.',minutes:12,focus:'both',level:'C1',phrases:[
    {id:'c1-disagree-merit',english:'I can see the merit in that approach.',portuguese:'Vejo os méritos dessa abordagem.',tip:'Merit indica o valor ou aspecto positivo de uma ideia.'},
    {id:'c1-disagree-concern',english:'My concern is that it may overlook a key constraint.',portuguese:'Minha preocupação é que isso possa ignorar uma restrição importante.',tip:'May indica possibilidade; overlook significa deixar de considerar.'},
    {id:'c1-disagree-alternative',english:'Would it be worth considering a phased rollout?',portuguese:'Valeria a pena considerar uma implantação gradual?',tip:'Would it be worth…? propõe uma alternativa com diplomacia.'},
    {id:'c1-disagree-align',english:'That would allow us to test the assumption before committing fully.',portuguese:'Isso nos permitiria testar a hipótese antes de nos comprometermos totalmente.',tip:'Allow us to significa permitir que façamos algo.'},
  ],question:'Qual frase apresenta uma alternativa de maneira diplomática?',options:['Would it be worth considering a phased rollout?','Your idea makes no sense.','We will never do that.'],answer:0,explanation:'Would it be worth…? levanta uma possibilidade sem rejeitar a outra pessoa.',activities:[
    {kind:'complete',prompt:'Complete: “It may ___ a key constraint.”',options:['overlook','overlooking','overlooked'],answer:'overlook',explanation:'Depois de may, use o verbo na forma básica.'},
    {kind:'order',prompt:'Explique como testar uma hipótese.',tokens:['test','allow','the','That','before','assumption','us','fully.','would','committing'],answer:'That would allow us to test the assumption before committing fully.',explanation:'Would allow us to + verbo descreve uma possibilidade futura.'},
  ]},
  {id:'c2-evaluate-claim',title:'Avalie uma afirmação com precisão',subtitle:'Diferencie evidência, inferência e certeza.',minutes:13,focus:'work',level:'C2',phrases:[
    {id:'c2-claim-support',english:'The available evidence lends some support to that interpretation.',portuguese:'As evidências disponíveis dão algum respaldo a essa interpretação.',tip:'Lend support to significa dar respaldo; some evita exagerar a força da evidência.'},
    {id:'c2-claim-correlation',english:'This does not, in itself, establish a causal relationship.',portuguese:'Isso, por si só, não estabelece uma relação causal.',tip:'In itself significa por si só; causal relationship é relação de causa e efeito.'},
    {id:'c2-claim-alternative',english:'An alternative explanation cannot be ruled out.',portuguese:'Não se pode descartar uma explicação alternativa.',tip:'Cannot be ruled out expressa que uma possibilidade continua aberta.'},
    {id:'c2-claim-caution',english:'The conclusion should therefore be treated with some caution.',portuguese:'A conclusão deve, portanto, ser tratada com certa cautela.',tip:'Treated with caution recomenda prudência sem afirmar que a conclusão é falsa.'},
  ],question:'Qual frase evita confundir associação com causalidade?',options:['This does not, in itself, establish a causal relationship.','The two events happened together, so one caused the other.','The claim is certainly true.'],answer:0,explanation:'A frase diferencia evidência observada de uma conclusão causal.',activities:[
    {kind:'complete',prompt:'Complete: “An alternative explanation cannot be ___ out.”',options:['ruled','rule','ruling'],answer:'ruled',explanation:'Cannot be ruled out usa a voz passiva: ser descartada.'},
    {kind:'order',prompt:'Recomende cautela na conclusão.',tokens:['therefore','with','The','some','treated','should','conclusion','caution.','be'],answer:'The conclusion should therefore be treated with some caution.',explanation:'Should be treated é uma recomendação na voz passiva.'},
  ]},
  {id:'c2-nuanced-recommendation',title:'Faça uma recomendação ponderada',subtitle:'Equilibre benefícios, ressalvas e condições de implementação.',minutes:13,focus:'both',level:'C2',phrases:[
    {id:'c2-rec-benefit',english:'On balance, the proposal appears to offer a net benefit.',portuguese:'Considerando o conjunto, a proposta parece oferecer um benefício líquido.',tip:'On balance resume uma avaliação que considera prós e contras.'},
    {id:'c2-rec-condition',english:'This would hold only insofar as the safeguards remain effective.',portuguese:'Isso só seria válido na medida em que as salvaguardas continuassem eficazes.',tip:'Insofar as significa “na medida em que” e limita uma afirmação.'},
    {id:'c2-rec-implementation',english:'A gradual implementation would mitigate the risk of disruption.',portuguese:'Uma implementação gradual reduziria o risco de interrupção.',tip:'Mitigate significa reduzir a gravidade ou o impacto de um risco.'},
    {id:'c2-rec-review',english:'The arrangement should be revisited if those conditions change.',portuguese:'O acordo deveria ser revisto se essas condições mudassem.',tip:'Should be revisited recomenda uma revisão futura.'},
  ],question:'Qual expressão limita a validade de uma recomendação?',options:['only insofar as the safeguards remain effective','on balance','a net benefit'],answer:0,explanation:'Only insofar as condiciona a validade à eficácia contínua das salvaguardas.',activities:[
    {kind:'complete',prompt:'Complete: “A gradual implementation would ___ the risk.”',options:['mitigate','mitigating','mitigated'],answer:'mitigate',explanation:'Would é seguido do verbo na forma básica.'},
    {kind:'order',prompt:'Apresente uma condição para revisar o acordo.',tokens:['if','should','The','those','revisited','change.','arrangement','conditions','be'],answer:'The arrangement should be revisited if those conditions change.',explanation:'Should be revisited indica que algo deveria ser revisto.'},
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
  // A new lesson added later must not revoke a level a learner already passed.
  const currentGroup=groups.find(group=>!passed(group.level.id));
  const unlockedLevels=new Set(groups.slice(0,currentGroup?groups.indexOf(currentGroup)+1:groups.length).map(group=>group.level.id));
  const currentLessonsDone=Boolean(currentGroup?.lessons.every(lesson=>completed.has(lesson.id)));
  return {courseLessons,groups,completedCount:courseLessons.filter(lesson=>completed.has(lesson.id)).length,currentLevel:currentGroup?.level.id??null,unlockedLevels,nextLesson:currentGroup?.lessons.find(lesson=>!completed.has(lesson.id)),examLevel:currentLessonsDone?currentGroup?.level.id:null,passed};
}
export function englishStreak(studyDates:string[],today=todayEnglishDate()):number{
  const dates=new Set(studyDates);let cursor=new Date(`${today}T12:00:00Z`);if(!dates.has(today))cursor.setUTCDate(cursor.getUTCDate()-1);let streak=0;
  while(dates.has(cursor.toISOString().slice(0,10))&&streak<365){streak++;cursor.setUTCDate(cursor.getUTCDate()-1);}return streak;
}
