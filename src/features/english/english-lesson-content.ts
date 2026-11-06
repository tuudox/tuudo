export type EnglishWordCard={word:string;meaning:string;memoryLink:string;example:string};
export type EnglishStructure={pattern:string;explanation:string;example:string};
export const englishLessonVocabulary:Record<string,EnglishWordCard[]>={
  introductions:[
    {word:'work',meaning:'trabalhar; trabalho',memoryLink:'“Work” pode ser o verbo trabalhar ou o substantivo trabalho. O contexto mostra qual sentido usar.',example:'I work offshore.'},
    {word:'offshore',meaning:'embarcado; em alto-mar',memoryLink:'Associação: imagine seu local de trabalho “fora da costa”, no mar.',example:'I work offshore.'},
    {word:'meet',meaning:'conhecer; encontrar alguém',memoryLink:'Lembre de “Nice to meet you”: uma frase usada ao conhecer alguém.',example:'Nice to meet you.'},
    {word:'do',meaning:'fazer',memoryLink:'Em “What do you do?”, do ajuda a formar a pergunta sobre o trabalho.',example:'What do you do?'},
  ],
  everyday:[
    {word:'usually',meaning:'geralmente',memoryLink:'Vem de “usual” (habitual). Usually descreve algo que acontece com frequência.',example:'I usually wake up at six.'},
    {word:'wake up',meaning:'acordar',memoryLink:'Pense no momento em que você desperta e sai do sono.',example:'I wake up at six.'},
    {word:'free time',meaning:'tempo livre',memoryLink:'Duas palavras familiares juntas: free = livre; time = tempo.',example:'What do you do in your free time?'},
    {word:'spend time',meaning:'passar tempo',memoryLink:'“Spend” também é gastar; com time, significa dedicar ou passar tempo.',example:'I like spending time with my family.'},
  ],
  'work-routine':[
    {word:'platform',meaning:'plataforma',memoryLink:'É parecido com a palavra portuguesa “plataforma”.',example:'I work on an oil platform.'},
    {word:'rotation',meaning:'escala; rodízio de trabalho',memoryLink:'Imagine a sequência que se repete: dias de trabalho e dias de folga.',example:'I work a fourteen-on, twenty-one-off rotation.'},
    {word:'responsible for',meaning:'responsável por',memoryLink:'Guarde “responsible for” como um bloco: responsável por algo.',example:'I am responsible for safety.'},
    {word:'safety',meaning:'segurança',memoryLink:'Associe à placa “Safety first” (Segurança em primeiro lugar).',example:'I am responsible for safety.'},
  ],
  clarify:[
    {word:'repeat',meaning:'repetir',memoryLink:'“Repeat” se parece com “repetir” e aparece em pedidos para ouvir de novo.',example:'Could you repeat that, please?'},
    {word:'slowly',meaning:'devagar',memoryLink:'É a forma adverbial de slow (lento): descreve como alguém fala.',example:'Could you speak more slowly?'},
    {word:'understand',meaning:'entender',memoryLink:'Pense em “I understand” como “eu entendo”.',example:'I didn’t understand.'},
    {word:'mean',meaning:'significar; querer dizer',memoryLink:'Use para perguntar o sentido de uma palavra, frase ou sinal.',example:'What does this mean?'},
  ],
  'meeting-update':[
    {word:'inspection',meaning:'inspeção; vistoria',memoryLink:'É cognato de “inspeção”; a escrita muda pouco.',example:'I’ve finished the inspection.'},
    {word:'equipment',meaning:'equipamento',memoryLink:'É cognato de “equipamento”; repare no final -ment.',example:'Check the equipment.'},
    {word:'next step',meaning:'próximo passo',memoryLink:'Next = próximo; step = passo. Pense na próxima ação da tarefa.',example:'The next step is to check the equipment.'},
    {word:'update',meaning:'atualização; atualizar',memoryLink:'Pode ser uma informação nova (substantivo) ou o ato de atualizar (verbo).',example:'I will send an update this afternoon.'},
  ],
  travel:[
    {word:'nearest',meaning:'mais próximo',memoryLink:'É o superlativo de near (perto): o lugar que fica mais perto.',example:'Where is the nearest bus stop?'},
    {word:'reservation',meaning:'reserva',memoryLink:'É cognato de “reserva”; aparece em hotel, restaurante ou viagem.',example:'I have a reservation.'},
    {word:'help',meaning:'ajuda; ajudar',memoryLink:'Pode ser substantivo ou verbo, assim como “ajuda/ajudar” em português.',example:'Could you help me, please?'},
    {word:'airport',meaning:'aeroporto',memoryLink:'Airport combina air (ar) + port (porto): o lugar dos voos.',example:'Is this the right way to the airport?'},
  ],
  'opinions-solutions':[
    {word:'perspective',meaning:'perspectiva; ponto de vista',memoryLink:'É cognato de “perspectiva”: o ângulo de onde alguém analisa uma situação.',example:'From my perspective, we should review the schedule.'},
    {word:'review',meaning:'revisar; analisar novamente',memoryLink:'Pense em “ver de novo” para conferir algo com atenção.',example:'We should review the schedule.'},
    {word:'recommend',meaning:'recomendar; sugerir',memoryLink:'É parecido com “recomendar”.',example:'I would recommend checking the figures first.'},
    {word:'unless',meaning:'a menos que',memoryLink:'Marca uma condição que pode impedir ou mudar o resultado.',example:'We can finish today unless something unexpected happens.'},
  ],
  'present-ideas':[
    {word:'overview',meaning:'visão geral',memoryLink:'View = visão; overview é uma visão ampla do assunto.',example:'I’ll begin with a brief overview of the issue.'},
    {word:'evidence',meaning:'evidência; provas',memoryLink:'É cognato de “evidência”.',example:'The evidence suggests a different approach.'},
    {word:'nevertheless',meaning:'ainda assim; apesar disso',memoryLink:'Use para ligar duas ideias em contraste: há uma dificuldade, ainda assim algo é possível.',example:'The plan is ambitious; nevertheless, it is achievable.'},
    {word:'clarify',meaning:'esclarecer; deixar claro',memoryLink:'É parecido com “clarificar”; use ao explicar melhor uma ideia.',example:'Let me clarify what I mean by that.'},
  ],
  'nuance-precision':[
    {word:'plausible',meaning:'plausível',memoryLink:'É cognato de “plausível”: algo que parece razoável, mas ainda pode precisar de prova.',example:'That interpretation is plausible.'},
    {word:'though',meaning:'embora; apesar de',memoryLink:'Introduz uma ressalva: a ideia vale, embora exista um limite.',example:'Though not entirely conclusive.'},
    {word:'subtle',meaning:'sutil',memoryLink:'É cognato de “sutil”: uma diferença pequena, mas perceptível.',example:'There is a subtle distinction.'},
    {word:'dismissive',meaning:'desdenhoso; que desconsidera',memoryLink:'Descreve uma resposta que trata a ideia de outra pessoa como se não importasse.',example:'Being direct is different from being dismissive.'},
  ],
};

export const englishLessonStructures:Record<string,EnglishStructure>={
  introductions:{pattern:'I + verbo + complemento',explanation:'Em frases simples, I (eu) vem antes do verbo. O verbo fica na forma básica: I work (eu trabalho).',example:'I work offshore.'},
  everyday:{pattern:'I usually + verbo',explanation:'Usually indica frequência e costuma vir antes do verbo principal. Com I, o verbo não recebe -s.',example:'I usually wake up at six.'},
  'work-routine':{pattern:'I work on + local de trabalho',explanation:'Use on para indicar que trabalha em uma plataforma ou embarcação. Responsible for introduz uma responsabilidade.',example:'I work on an oil platform. / I am responsible for safety.'},
  clarify:{pattern:'Could you + verbo…?',explanation:'Could you deixa o pedido educado. Depois de could you, use o verbo na forma básica: repeat, speak, help.',example:'Could you repeat that, please?'},
  'meeting-update':{pattern:'The next step is to + verbo',explanation:'Depois de “the next step is to”, use o verbo na forma básica: to check, to send.',example:'The next step is to check the equipment.'},
  travel:{pattern:'Could you + verbo…? / Is this the right way to…?',explanation:'Use Could you para pedir ajuda com educação. Use Is this the right way to…? para confirmar um caminho.',example:'Could you help me, please? / Is this the right way to the airport?'},
  'opinions-solutions':{pattern:'From my perspective… / I would recommend + verbo-ing',explanation:'A primeira expressão apresenta seu ponto de vista. Depois de recommend, o verbo costuma terminar em -ing.',example:'From my perspective, we should review the schedule.'},
  'present-ideas':{pattern:'The evidence suggests that…',explanation:'Suggests concorda com evidence, que funciona como sujeito singular. Nevertheless introduz contraste formal.',example:'The evidence suggests that we need a different approach.'},
  'nuance-precision':{pattern:'…, though not entirely…',explanation:'Though introduz uma ressalva. Essa estrutura ajuda a reconhecer limites sem descartar toda a ideia.',example:'That interpretation is plausible, though not entirely conclusive.'},
};
