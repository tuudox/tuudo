export type OffshoreCycle = {
  id: string;
  embarkDate: string;
  disembarkDate: string;
  platform: string;
  company: string;
  contract: string;
  rotation: string;
  status: 'planejado' | 'embarcado' | 'concluido';
  notes: string;
};

export type OffshoreCourse = {
  id: string;
  name: string;
  code: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  alertDays: number;
  emailNotifications: boolean;
  documentUrl: string;
  notes: string;
};

export type OffshoreOvertime = {
  id: string;
  cycleId: string;
  date: string;
  hours: number;
  kind: 'extra' | 'sobreaviso';
  notes: string;
};

export type OffshorePlanItem = {
  id: string;
  cycleId: string;
  title: string;
  dueDate: string;
  done: boolean;
};

export type OffshoreTracking = {
  cycles: OffshoreCycle[];
  courses: OffshoreCourse[];
  overtime: OffshoreOvertime[];
  planItems: OffshorePlanItem[];
};

export const emptyOffshoreTracking: OffshoreTracking = { cycles: [], courses: [], overtime: [], planItems: [] };

const text = (value: unknown, fallback = '') => typeof value === 'string' ? value.trim() : fallback;
export const isValidOffshoreDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const validDate = (value: unknown) => isValidOffshoreDate(value) ? value : '';
const id = (value: unknown) => text(value) || crypto.randomUUID();
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const signedDateDiff = (start: string, end: string) => Math.round((Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86_400_000);
const dateDiff = (start: string, end: string) => Math.max(0, signedDateDiff(start, end));

export function normalizeOffshoreTracking(value: unknown): OffshoreTracking {
  if (!value || typeof value !== 'object') return structuredClone(emptyOffshoreTracking);
  const state = value as Record<string, unknown>;
  const cycles = Array.isArray(state.cycles) ? state.cycles.flatMap(raw => {
    if (!raw || typeof raw !== 'object') return [];
    const row = raw as Record<string, unknown>;
    const embarkDate = validDate(row.embarkDate ?? row.data_embarque);
    const disembarkDate = validDate(row.disembarkDate ?? row.data_desembarque);
    const platform = text(row.platform ?? row.plataforma);
    const rawDisembarkDate = row.disembarkDate ?? row.data_desembarque;
    if (!embarkDate || !platform || rawDisembarkDate && !disembarkDate || disembarkDate && disembarkDate < embarkDate) return [];
    const rawStatus = text(row.status).toLocaleLowerCase('pt-BR');
    const status: OffshoreCycle['status'] = /planej/.test(rawStatus) ? 'planejado' : /embarc|andamento|atual/.test(rawStatus) || !disembarkDate ? 'embarcado' : 'concluido';
    return [{
      id: id(row.id), embarkDate, disembarkDate, platform,
      company: text(row.company ?? row.empresa), contract: text(row.contract ?? row.contrato),
      rotation: text(row.rotation ?? row.regime, 'Variável'), status, notes: text(row.notes ?? row.observacoes),
    }];
  }) : [];
  const sourceCourses = state.courses ?? state.certifications;
  const courses = Array.isArray(sourceCourses) ? sourceCourses.flatMap(raw => {
    if (!raw || typeof raw !== 'object') return [];
    const row = raw as Record<string, unknown>;
    const name = text(row.name ?? row.nome);
    const expiryDate = validDate(row.expiryDate ?? row.data_vencimento);
    const rawIssueDate = row.issueDate ?? row.data_emissao;
    const issueDate = validDate(rawIssueDate);
    if (!name || !expiryDate || rawIssueDate && !issueDate || issueDate && issueDate > expiryDate) return [];
    const alertDays = Number(row.alertDays ?? row.alerta_dias ?? 90);
    return [{
      id: id(row.id), name, code: text(row.code ?? row.numero), issuer: text(row.issuer ?? row.entidade),
      issueDate, expiryDate,
      alertDays: Number.isFinite(alertDays) ? Math.min(365, Math.max(0, Math.round(alertDays))) : 90,
      emailNotifications: row.emailNotifications === true || row.notif_email === true,
      documentUrl: text(row.documentUrl ?? row.arquivo_url), notes: text(row.notes ?? row.observacoes),
    }];
  }) : [];
  const sourceOvertime = state.overtime ?? state.offshore_overtime;
  const overtime = Array.isArray(sourceOvertime) ? sourceOvertime.flatMap(raw => {
    if (!raw || typeof raw !== 'object') return [];
    const row = raw as Record<string, unknown>;
    const date = validDate(row.date ?? row.data);
    const hours = Number(row.hours ?? row.horas ?? row.quantidade_horas);
    if (!date || !Number.isFinite(hours) || hours <= 0 || hours > 1000) return [];
    return [{ id: id(row.id), cycleId: text(row.cycleId ?? row.cycle_id ?? row.ciclo_id), date, hours, kind: /sobreaviso/i.test(text(row.kind ?? row.tipo)) ? 'sobreaviso' as const : 'extra' as const, notes: text(row.notes ?? row.observacoes ?? row.descricao) }];
  }) : [];
  const planItems = Array.isArray(state.planItems) ? state.planItems.flatMap(raw => {
    if (!raw || typeof raw !== 'object') return [];
    const row = raw as Record<string, unknown>;
    const title = text(row.title);
    if (!title) return [];
    return [{ id: id(row.id), cycleId: text(row.cycleId), title: title.slice(0, 140), dueDate: validDate(row.dueDate), done: row.done === true }];
  }) : [];
  return { cycles, courses, overtime, planItems };
}

export function importFinzenBackup(value: unknown): OffshoreTracking {
  if (!value || typeof value !== 'object' || !('dados' in value)) throw new Error('Este arquivo não parece ser um backup do FinZen.');
  const data = (value as { dados?: Record<string, unknown> }).dados;
  if (!data || !Array.isArray(data.offshore_cycles) || !Array.isArray(data.certifications)) throw new Error('O backup não contém ciclos de embarque e cursos.');
  return normalizeOffshoreTracking({ cycles: data.offshore_cycles, courses: data.certifications, overtime: data.offshore_overtime });
}

export function cycleDays(cycle: OffshoreCycle, reference = today()) {
  if (cycle.status === 'planejado' || reference < cycle.embarkDate) return 0;
  const end = cycle.disembarkDate && cycle.disembarkDate < reference ? cycle.disembarkDate : reference;
  return Math.max(1, dateDiff(cycle.embarkDate, end));
}

export function offshoreYearStats(state: OffshoreTracking, year = Number(today().slice(0, 4))) {
  const yearStart = `${year}-01-01`, yearEndExclusive = `${year + 1}-01-01`, reference = today();
  const intervals = state.cycles.flatMap(cycle => {
    if (cycle.status === 'planejado' || cycle.embarkDate >= yearEndExclusive || cycle.disembarkDate && cycle.disembarkDate < yearStart) return [];
    const start = cycle.embarkDate < yearStart ? yearStart : cycle.embarkDate;
    const rawEnd = cycle.disembarkDate || reference;
    const end = rawEnd > yearEndExclusive ? yearEndExclusive : rawEnd;
    if (end < start) return [];
    return [[Date.parse(`${start}T12:00:00Z`), Math.max(Date.parse(`${start}T12:00:00Z`) + 86_400_000, Date.parse(`${end}T12:00:00Z`))] as const];
  }).sort((left, right) => left[0] - right[0]);
  let daysOffshore = 0;
  let activeInterval: [number, number] | undefined;
  for (const interval of intervals) {
    if (!activeInterval || interval[0] > activeInterval[1]) {
      if (activeInterval) daysOffshore += Math.round((activeInterval[1] - activeInterval[0]) / 86_400_000);
      activeInterval = [...interval];
    } else activeInterval[1] = Math.max(activeInterval[1], interval[1]);
  }
  if (activeInterval) daysOffshore += Math.round((activeInterval[1] - activeInterval[0]) / 86_400_000);
  const cycles = state.cycles.filter(cycle => cycle.status === 'concluido' && cycle.embarkDate < yearEndExclusive && cycle.disembarkDate >= yearStart);
  const current = state.cycles.find(cycle => cycle.status === 'embarcado' && cycle.embarkDate <= reference && (!cycle.disembarkDate || cycle.disembarkDate >= reference));
  const extraHours = current ? state.overtime.filter(item => item.cycleId === current.id).reduce((sum, item) => sum + item.hours, 0) : 0;
  const calendarYearLength = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1 ? 366 : 365;
  const elapsedYearDays = year < Number(reference.slice(0, 4))
    ? calendarYearLength
    : year > Number(reference.slice(0, 4))
      ? 0
      : Math.min(calendarYearLength, Math.floor((Date.parse(`${reference}T12:00:00Z`) - Date.parse(`${yearStart}T12:00:00Z`)) / 86_400_000) + 1);
  return { daysOffshore, daysAtHome: Math.max(0, elapsedYearDays - daysOffshore), completedCycles: cycles.length, currentCycle: current, currentCycleDays: current ? cycleDays(current, reference) : 0, currentExtraHours: extraHours };
}

export function hasOverlappingOffshoreCycle(cycles: OffshoreCycle[], candidate: Omit<OffshoreCycle, 'id'>, ignoreId?: string, reference = today()) {
  const candidateEnd = candidate.disembarkDate || (candidate.status === 'planejado' ? '' : reference);
  if (!candidateEnd) return false;
  const candidateExclusiveEnd = Math.max(Date.parse(`${candidate.embarkDate}T12:00:00Z`) + 86_400_000, Date.parse(`${candidateEnd}T12:00:00Z`));
  const candidateStart = Date.parse(`${candidate.embarkDate}T12:00:00Z`);
  return cycles.some(cycle => {
    if (cycle.id === ignoreId) return false;
    const cycleEnd = cycle.disembarkDate || (cycle.status === 'planejado' ? '' : reference);
    if (!cycleEnd) return false;
    const start = Date.parse(`${cycle.embarkDate}T12:00:00Z`);
    const end = Math.max(start + 86_400_000, Date.parse(`${cycleEnd}T12:00:00Z`));
    return candidateStart < end && start < candidateExclusiveEnd;
  });
}

export function courseValidity(course: OffshoreCourse, reference = today()) {
  const remainingDays = signedDateDiff(reference, course.expiryDate);
  if (course.expiryDate < reference) return { remainingDays, status: 'expired' as const, label: `Vencido há ${Math.abs(remainingDays)}d` };
  if (remainingDays <= course.alertDays) return { remainingDays, status: 'warning' as const, label: `Vence em ${remainingDays}d` };
  return { remainingDays, status: 'valid' as const, label: `Vence em ${remainingDays}d` };
}

export function createOffshoreCycle(input: Omit<OffshoreCycle, 'id'>): OffshoreCycle { return { ...input, id: crypto.randomUUID() }; }
export function createOffshoreCourse(input: Omit<OffshoreCourse, 'id'>): OffshoreCourse { return { ...input, id: crypto.randomUUID() }; }
export function createOffshoreOvertime(input: Omit<OffshoreOvertime, 'id'>): OffshoreOvertime { return { ...input, id: crypto.randomUUID() }; }
