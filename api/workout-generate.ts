declare const process: { env: Record<string, string | undefined> };

type Request = { method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown; socket?: { remoteAddress?: string } };
type Response = { status: (code: number) => Response; json: (body: unknown) => void; setHeader: (name: string, value: string) => void; end: () => void };
type Candidate = { name: string; focus: string; equipment: string };
type Input = { profile: { goal: string; frequency: number; weekdays: number[]; setup: string; experience: string; focus: string[]; equipment?: string[]; minutes?: number }; candidates: Candidate[] };
const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
const photoPrefix = 'data:image/jpeg;base64,';
const photoAngles = ['Frente', 'Costas', 'Lateral esquerda', 'Lateral direita'];
type PhotoPair = { angle: string; before: string; after: string };

function validPhoto(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 180000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function validPairs(value: unknown): value is PhotoPair[] {
  return Array.isArray(value) && value.length > 0 && value.length <= photoAngles.length &&
    value.every(pair => pair && photoAngles.includes(pair.angle) && validPhoto(pair.before) && validPhoto(pair.after)) &&
    new Set(value.map(pair => pair.angle)).size === value.length;
}

async function comparePhotos(pairs: PhotoPair[], apiKey: string, res: Response) {
  const parts = [
    { text: [
      'Você é um assistente de acompanhamento de musculação. Compare os registros em português do Brasil, usando critérios de avaliação do treinamento resistido, sem se apresentar como educador físico.',
      'Por ângulo, a primeira foto é a inicial e a segunda é a mais recente. Comece pela comparabilidade: observe pose, contração, distância, iluminação, roupas e enquadramento. Quando essas diferenças comprometerem a comparação, diga o que ficou inconclusivo.',
      'Descreva por ângulo apenas mudanças visíveis de contorno ou definição aparente que sejam consistentes entre as imagens. Use linguagem neutra e cite a região observada. Não preencha lacunas nem atribua a mudança ao treino com base nas fotos.',
      'Fotos não medem força, hipertrofia, composição corporal, peso ou circunferências. Não estime esses valores, não avalie lesões, não diagnostique, não identifique a pessoa e não prescreva treino com base nas imagens.',
      'Termine com próximos registros: como repetir as condições das fotos e quais dados poderiam corroborar a observação, como carga e repetições com técnica e esforço comparáveis ou medidas tomadas do mesmo modo. Não suponha que esses dados foram fornecidos.',
      'Use títulos em texto simples: Comparabilidade, Observações por ângulo e Próximos registros. Escreva parágrafos curtos, sem Markdown.',
    ].join('\n') },
    ...pairs.flatMap(pair => [
      { text: pair.angle + ' · registro inicial' },
      { inline_data: { mime_type: 'image/jpeg', data: pair.before.slice(photoPrefix.length) } },
      { text: pair.angle + ' · registro mais recente' },
      { inline_data: { mime_type: 'image/jpeg', data: pair.after.slice(photoPrefix.length) } },
    ]),
  ];
  try {
    const response = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { maxOutputTokens: 900 } }),
      signal: AbortSignal.timeout(25000),
    });
    if (response.status === 429) return res.status(429).json({ error: 'A cota da IA está ocupada. Aguarde e tente novamente.' });
    if (response.ok) {
      const result = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> };
      const analysis = result.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join('').trim();
      if (analysis) return res.status(200).json({ analysis });
    }
  } catch {
    return res.status(502).json({ error: 'Não foi possível comparar as fotos agora. Tente novamente.' });
  }
  return res.status(502).json({ error: 'O Gemini não conseguiu comparar estas fotos. Tente novamente.' });
}

const validFocus = new Set(['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core']);
const validGoals = new Set(['hypertrophy', 'fat_loss', 'strength', 'wellbeing']);


export default async function handler(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'A IA ainda não está configurada.' });
  const authHeader = req.headers.authorization;
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !supabaseUrl || !supabaseKey) return res.status(401).json({ error: 'Entre na sua conta para usar a IA.' });
  try {
    const auth = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: supabaseKey, authorization: `Bearer ${token}` } });
    if (!auth.ok) return res.status(401).json({ error: 'Sua sessão expirou. Entre novamente e tente de novo.' });
  } catch { return res.status(503).json({ error: 'Não foi possível validar sua conta.' }); }
  const input = req.body as (Input & { action?: string; pairs?: unknown }) | undefined;
  const comparing = input?.action === 'compare-photos';
  const pairs = comparing && validPairs(input.pairs) ? input.pairs : null;
  if (comparing && !pairs) return res.status(400).json({ error: 'Selecione duas fotos válidas de pelo menos um mesmo ângulo.' });
  const profile = input?.profile;
  if (!comparing && (!profile || !validGoals.has(profile.goal) || !Number.isInteger(profile.frequency) || profile.frequency < 2 || profile.frequency > 7 || !Array.isArray(profile.weekdays) || profile.weekdays.length !== profile.frequency || new Set(profile.weekdays).size !== profile.frequency || profile.weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6) || !['full_gym', 'home_weights', 'bodyweight', 'studio'].includes(profile.setup) || !['beginner', 'intermediate', 'advanced'].includes(profile.experience) || !Array.isArray(profile.focus) || profile.focus.some(group => !validFocus.has(group)))) return res.status(400).json({ error: 'Confira objetivo, experiência e frequência escolhida.' });
  const candidates = Array.isArray(input?.candidates) ? input.candidates.filter(item => item && typeof item.name === 'string' && item.name.length <= 100 && validFocus.has(item.focus) && typeof item.equipment === 'string').slice(0, 500) : [];
  if (!comparing && candidates.length < 4) return res.status(400).json({ error: 'Não há exercícios suficientes para esses filtros. Amplie os equipamentos ou regiões.' });
  try {
    const quota = await fetch(`${supabaseUrl}/rest/v1/rpc/claim_workout_ai_generation`, {
      method: 'POST',
      headers: { apikey: supabaseKey, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: '{}',
    });
    if (!quota.ok) return res.status(503).json({ error: 'Não foi possível conferir o limite de uso da IA. Tente novamente.' });
    const allowed = await quota.json() as boolean;
    if (!allowed) return res.status(429).json({ error: 'Limite de 4 solicitações de IA por hora atingido. Tente novamente mais tarde.' });
  } catch { return res.status(503).json({ error: 'Não foi possível conferir o limite de uso da IA. Tente novamente.' }); }
  if (pairs) return comparePhotos(pairs, apiKey, res);
  if (!profile) return res.status(400).json({ error: 'Dados da ficha inválidos.' });
  const candidateText = candidates.map(item => `${item.name} | ${item.focus} | ${item.equipment}`).join('\n');
  const prompt = `Você é um assistente que organiza sugestões gerais de treino de musculação. Gere uma programação semanal simples, equilibrada e editável em português do Brasil. Não diagnostique, não prescreva para lesões e não recomende cargas absolutas. Use APENAS exercícios da lista autorizada, mantendo os nomes exatos e grupos musculares correspondentes. Faça 3 a 7 exercícios por dia, sem exceder 12; respeite experiência, objetivo, equipamentos, frequência e descanso. Para iniciante, use 2 ou 3 séries; intermediário, 3; avançado, 3 ou 4. Use faixas de repetições adequadas: força 3–6, hipertrofia 6–15, condicionamento 8–20. Descanso entre 45 e 180 segundos. Não associe treinos a dias da semana. Use os weekdays somente como identificadores de sequência de 0 a frequency - 1, sem nomes de dias da semana.\n\nPerfil: ${JSON.stringify({ goal: profile.goal, frequency: profile.frequency, weekdays: profile.weekdays, setup: profile.setup, experience: profile.experience, focus: profile.focus, equipment: profile.equipment || [], minutes: profile.minutes || null })}\n\nExercícios permitidos (nome | grupo | equipamento):\n${candidateText}\n\nRetorne somente JSON com split e days. Cada day deve ter weekday, title e exercises. Cada exercise deve ter name, focus, sets, reps e restSeconds.`;
  try {
    const response = await fetch(geminiUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { split: { type: 'STRING' }, days: { type: 'ARRAY', items: { type: 'OBJECT', properties: { weekday: { type: 'INTEGER' }, title: { type: 'STRING' }, exercises: { type: 'ARRAY', items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, focus: { type: 'STRING', enum: [...validFocus] }, sets: { type: 'INTEGER' }, reps: { type: 'STRING' }, restSeconds: { type: 'INTEGER' } }, required: ['name', 'focus', 'sets', 'reps', 'restSeconds'] } } }, required: ['weekday', 'title', 'exercises'] } } }, required: ['split', 'days'] } } }),
    });
    if (response.status === 429) return res.status(429).json({ error: 'A cota gratuita da IA está ocupada ou foi atingida. Aguarde e tente novamente.' });
    if (!response.ok) return res.status(502).json({ error: 'O Gemini não conseguiu gerar agora. Sua programação atual não foi alterada.' });
    const result = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = result.candidates?.[0]?.content?.parts?.find(part => typeof part.text === 'string')?.text;
    if (!text) return res.status(502).json({ error: 'A IA retornou uma resposta vazia. Tente novamente.' });
    const generated = JSON.parse(text) as { split?: unknown; days?: unknown };
    return res.status(200).json(generated);
  } catch { return res.status(502).json({ error: 'Não foi possível gerar a ficha agora. Tente novamente.' }); }
}
