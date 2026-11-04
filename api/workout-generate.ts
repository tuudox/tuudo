type Request = { method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown; socket?: { remoteAddress?: string } };
type Response = { status: (code: number) => Response; json: (body: unknown) => void; setHeader: (name: string, value: string) => void; end: () => void };
type Candidate = { name: string; focus: string; equipment: string };
type Input = { profile: { goal: string; frequency: number; weekdays: number[]; setup: string; experience: string; focus: string[]; equipment?: string[]; minutes?: number }; candidates: Candidate[] };
const validFocus = new Set(['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core']);
const validGoals = new Set(['hypertrophy', 'fat_loss', 'strength', 'wellbeing']);


export default async function handler(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método não permitido.' }); }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'A IA ainda não está configurada. A montagem manual continua disponível.' });
  const authHeader = req.headers.authorization;
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !supabaseUrl || !supabaseKey) return res.status(401).json({ error: 'Entre na sua conta para gerar uma ficha com IA.' });
  try {
    const auth = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: supabaseKey, authorization: `Bearer ${token}` } });
    if (!auth.ok) return res.status(401).json({ error: 'Sua sessão expirou. Entre novamente e tente de novo.' });
  } catch { return res.status(503).json({ error: 'Não foi possível validar sua conta.' }); }
  let input: Input;
  try { input = req.body as Input; } catch { return res.status(400).json({ error: 'Dados da ficha inválidos.' }); }
  const profile = input?.profile;
  if (!profile || !validGoals.has(profile.goal) || !Number.isInteger(profile.frequency) || profile.frequency < 2 || profile.frequency > 7 || !Array.isArray(profile.weekdays) || profile.weekdays.length !== profile.frequency || new Set(profile.weekdays).size !== profile.frequency || profile.weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6) || !['full_gym', 'home_weights', 'bodyweight', 'studio'].includes(profile.setup) || !['beginner', 'intermediate', 'advanced'].includes(profile.experience) || !Array.isArray(profile.focus) || profile.focus.some(group => !validFocus.has(group))) return res.status(400).json({ error: 'Confira objetivo, experiência e frequência escolhida.' });
  const candidates = Array.isArray(input.candidates) ? input.candidates.filter(item => item && typeof item.name === 'string' && item.name.length <= 100 && validFocus.has(item.focus) && typeof item.equipment === 'string').slice(0, 500) : [];
  if (candidates.length < 4) return res.status(400).json({ error: 'Não há exercícios suficientes para esses filtros. Amplie os equipamentos ou regiões.' });
  try {
    const quota = await fetch(`${supabaseUrl}/rest/v1/rpc/claim_workout_ai_generation`, {
      method: 'POST',
      headers: { apikey: supabaseKey, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: '{}',
    });
    if (!quota.ok) return res.status(503).json({ error: 'Não foi possível conferir o limite de uso da IA. Tente novamente.' });
    const allowed = await quota.json() as boolean;
    if (!allowed) return res.status(429).json({ error: 'Limite de 4 gerações por hora atingido. Tente novamente mais tarde.' });
  } catch { return res.status(503).json({ error: 'Não foi possível conferir o limite de uso da IA. Tente novamente.' }); }
  const candidateText = candidates.map(item => `${item.name} | ${item.focus} | ${item.equipment}`).join('\n');
  const prompt = `Você é um assistente que organiza sugestões gerais de treino de musculação. Gere uma programação semanal simples, equilibrada e editável em português do Brasil. Não diagnostique, não prescreva para lesões e não recomende cargas absolutas. Use APENAS exercícios da lista autorizada, mantendo os nomes exatos e grupos musculares correspondentes. Faça 3 a 7 exercícios por dia, sem exceder 12; respeite experiência, objetivo, equipamentos, frequência e descanso. Para iniciante, use 2 ou 3 séries; intermediário, 3; avançado, 3 ou 4. Use faixas de repetições adequadas: força 3–6, hipertrofia 6–15, condicionamento 8–20. Descanso entre 45 e 180 segundos. Não associe treinos a dias da semana. Use os weekdays somente como identificadores de sequência de 0 a frequency - 1, sem nomes de dias da semana.\n\nPerfil: ${JSON.stringify({ goal: profile.goal, frequency: profile.frequency, weekdays: profile.weekdays, setup: profile.setup, experience: profile.experience, focus: profile.focus, equipment: profile.equipment || [], minutes: profile.minutes || null })}\n\nExercícios permitidos (nome | grupo | equipamento):\n${candidateText}\n\nRetorne somente JSON com split e days. Cada day deve ter weekday, title e exercises. Cada exercise deve ter name, focus, sets, reps e restSeconds.`;
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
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
