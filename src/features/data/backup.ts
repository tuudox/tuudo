import type { FinanceData, Movement } from '../finance/finance-data';
import { defaultDueAlertPreferences } from '../finance/due-alert-preferences';
import { validateTrainingPlan, type TrainingPlan } from '../workouts/workout-plan';
import { normalizeOffshoreTracking, type OffshoreTracking } from '../offshore/offshore-data';
import { isShiftPlannerData, type ShiftPlannerData } from '../calendar/shift-schedule';
import { englishLessons, normalizeEnglishStudy, type EnglishStudy } from '../english/english-data';

export type BackupTask = { id: string; title: string; done: boolean; version: number; created_at: string; updated_at: string };
export type BackupBudget = { id: string; month: string; currency: 'BRL' | 'USD'; category: string; limit_cents: number; created_at: string; updated_at: string };
export type BackupTrainingPlan = { id: string; schema_version: 1; state: TrainingPlan; created_at: string; updated_at: string };
export type BackupAgendaEvent = { id: string; title: string; notes: string; starts_at: string; duration_minutes: number; reminder_minutes: number | null; created_at: string; updated_at: string };
export type BackupOffshoreTracking = { schema_version: 1; state: OffshoreTracking; updated_at: string };
export type BackupWaterPreference = { enabled:boolean;target_ml:number;interval_minutes:number;start_time:string;end_time:string;updated_at:string };
export type BackupWaterIntake = { id:string;amount_ml:number;consumed_at:string;created_at:string };
export type BackupShiftPlanner = { state: ShiftPlannerData; updated_at: string };
export type BackupEnglishStudy = { schema_version: 1; state: EnglishStudy; updated_at: string };
export type AppBackup = {
  format: 'tuudo.app.backup';
  version: 1;
  exported_at: string;
  tables: {
    tasks: BackupTask[];
    category_budgets: BackupBudget[];
    finance_snapshot: { schema_version: 1; state: FinanceData; updated_at: string } | null;
    finance_notification_preferences: { days_ahead: 3 | 7 | 14 | 30; excluded_account_ids: string[]; excluded_card_ids: string[]; budget_alerts_enabled: boolean; budget_alert_threshold: 80 | 90 | 100; budget_telegram_enabled: boolean; updated_at: string };
    training_plans: BackupTrainingPlan[];
    agenda_events: BackupAgendaEvent[];
    offshore_snapshot?: BackupOffshoreTracking | null;
    water_preferences?: BackupWaterPreference | null;
    water_intakes?: BackupWaterIntake[];
    shift_planner_state?: BackupShiftPlanner | null;
    english_study?: BackupEnglishStudy | null;
  };
};

type Row = Record<string, unknown>;
const row = (value: unknown): Row => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('A estrutura do arquivo não é válida.');
  return value as Row;
};
const text = (value: unknown, max = 2000): string => {
  if (typeof value !== 'string' || value.length > max) throw new Error('Há textos inválidos no arquivo.');
  return value;
};
const uuid = (value: unknown) => {
  const valueText = text(value, 80);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(valueText)) throw new Error('Há identificadores inválidos no arquivo.');
  return valueText;
};
const dateTime = (value: unknown) => {
  const result = text(value, 80);
  if (!Number.isFinite(Date.parse(result))) throw new Error('Há datas inválidas no arquivo.');
  return result;
};
function validateFinance(state: Row): FinanceData {
  const list = (value: unknown, name: string): Row[] => {
    if (!Array.isArray(value) || value.length > 50000) throw new Error(`A lista de ${name} está incompleta.`);
    return value.map(row);
  };
  const requiredText = (value: unknown) => {
    const result = text(value, 2000).trim();
    if (!result) throw new Error('Há informações financeiras sem descrição.');
    return result;
  };
  const amount = (value: unknown) => {
    if (!Number.isSafeInteger(value)) throw new Error('Há valores financeiros inválidos.');
    return Number(value);
  };
  const expenseClassification=(item:Row)=>{
    if(item.expensePriority!==undefined&&!['essential','important','flexible'].includes(String(item.expensePriority)))throw new Error('Há uma prioridade de despesa inválida.');
    if(item.expenseFrequency!==undefined&&!['fixed','variable','occasional'].includes(String(item.expenseFrequency)))throw new Error('Há uma frequência de despesa inválida.');
    return {expensePriority:item.expensePriority as 'essential'|'important'|'flexible'|undefined,expenseFrequency:item.expenseFrequency as 'fixed'|'variable'|'occasional'|undefined};
  };
  const date = (value: unknown) => {
    const result = text(value, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || new Date(`${result}T12:00:00Z`).toISOString().slice(0, 10) !== result) throw new Error('Há datas financeiras inválidas.');
    return result;
  };
  const unique = (values: Row[]) => {
    const ids = values.map(item => text(item.id, 200));
    if (ids.some(id => !id) || new Set(ids).size !== ids.length) throw new Error('Há identificadores financeiros ausentes ou repetidos.');
  };
  const accounts = list(state.accounts, 'contas').map(item => {
    if (item.currency !== 'BRL' && item.currency !== 'USD') throw new Error('Há uma moeda financeira inválida.');
    if (item.archived !== undefined && typeof item.archived !== 'boolean') throw new Error('Há uma situação de conta inválida.');
    if (item.isInvestment !== undefined && typeof item.isInvestment !== 'boolean') throw new Error('Há uma classificação de conta inválida.');
    return { id: requiredText(item.id), name: requiredText(item.name), currency: item.currency, balance: amount(item.balance), archived: item.archived as boolean | undefined, isInvestment: item.isInvestment as boolean | undefined };
  });
  unique(accounts);
  const accountIds = new Set(accounts.map(item => item.id));
  const movements:Movement[] = list(state.movements, 'lançamentos').map(item => {
    if (!accountIds.has(text(item.accountId, 200)) || !['receita', 'despesa'].includes(String(item.type)) || !['pago', 'pendente'].includes(String(item.status))) throw new Error('Há lançamentos sem vínculo ou com situação inválida.');
    return { ...item, ...expenseClassification(item), id: requiredText(item.id), accountId: requiredText(item.accountId), title: requiredText(item.title), category: requiredText(item.category), date: date(item.date), cents: amount(item.cents), type:item.type as 'receita'|'despesa', status:item.status as 'pago'|'pendente', notes:item.notes===undefined?undefined:text(item.notes,500), recurringId:item.recurringId===undefined?undefined:text(item.recurringId,200), occurrenceMonth:item.occurrenceMonth===undefined?undefined:text(item.occurrenceMonth,7) };
  });
  unique(movements);
  const transfers = list(state.transfers, 'transferências').map(item => {
    if (!accountIds.has(text(item.fromId, 200)) || !accountIds.has(text(item.toId, 200)) || item.fromId === item.toId || !['pago', 'pendente'].includes(String(item.status))) throw new Error('Há transferências sem vínculo ou com situação inválida.');
    return { ...item, id: requiredText(item.id), fromId: requiredText(item.fromId), toId: requiredText(item.toId), title: requiredText(item.title), date: date(item.date), cents: amount(item.cents), status:item.status as 'pago'|'pendente' };
  });
  unique(transfers);
  const cards = list(state.cards, 'cartões').map(item => {
    if (typeof item.active !== 'boolean' || !Number.isInteger(item.closingDay) || Number(item.closingDay) < 1 || Number(item.closingDay) > 31 || !Number.isInteger(item.dueDay) || Number(item.dueDay) < 1 || Number(item.dueDay) > 31) throw new Error('Há cartões com dados inválidos.');
    return { ...item, id: requiredText(item.id), name: requiredText(item.name), bank: text(item.bank, 200), limit: amount(item.limit), active: item.active, closingDay: Number(item.closingDay), dueDay: Number(item.dueDay) };
  });
  unique(cards);
  const cardIds = new Set(cards.map(item => item.id));
  const expenseRecurring=list(state.expenseRecurring??[],'despesas recorrentes').map(item=>{
    const id=requiredText(item.id),accountId=requiredText(item.accountId),startMonth=text(item.startMonth,7),startDate=date(item.startDate),endMonth=item.endMonth===undefined?undefined:text(item.endMonth,7);
    if(!accountIds.has(accountId)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth)||startDate.slice(0,7)!==startMonth||endMonth!==undefined&&(!/^\d{4}-(0[1-9]|1[0-2])$/.test(endMonth)||endMonth<startMonth)||!Array.isArray(item.skippedMonths)||!['pago','pendente'].includes(String(item.firstStatus)))throw new Error('Há uma despesa recorrente com dados inválidos.');
    const skippedMonths=item.skippedMonths.map(value=>text(value,7));
    if(skippedMonths.some(value=>!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)))throw new Error('Há meses ignorados inválidos em uma despesa recorrente.');
    const cents=amount(item.cents);
    if(cents<=0)throw new Error('Há uma despesa recorrente com valor inválido.');
    return {id,accountId,title:requiredText(item.title),category:requiredText(item.category),cents,startMonth,startDate,endMonth,skippedMonths,firstStatus:item.firstStatus as 'pago'|'pendente',recordedAt:item.recordedAt===undefined?undefined:text(item.recordedAt,40),...expenseClassification(item)};
  });
  unique(expenseRecurring);
  const recurringIds=new Set(expenseRecurring.map(item=>item.id));
  for(const movement of movements)if(movement.recurringId&&(!recurringIds.has(text(movement.recurringId,200))||!/^\d{4}-(0[1-9]|1[0-2])$/.test(text(movement.occurrenceMonth,7))))throw new Error('Há um lançamento vinculado a uma recorrência inválida.');
  const charges = list(state.charges, 'compras de cartão').map(item => {
    const month = text(item.month, 7), installment = Number(item.installment), installments = Number(item.installments);
    if (!cardIds.has(text(item.cardId, 200)) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !Number.isInteger(installments) || installments < 1 || !Number.isInteger(installment) || installment < 1 || installment > installments || !['aberta', 'paga'].includes(String(item.status))) throw new Error('Há compras de cartão com dados inválidos.');
    return { ...item, ...expenseClassification(item), id: requiredText(item.id), cardId: requiredText(item.cardId), title: requiredText(item.title), category: requiredText(item.category), date: date(item.date), cents: amount(item.cents), month, installment, installments };
  });
  unique(charges);
  if (state.balanceDate !== null && state.balanceDate !== undefined) date(state.balanceDate);
  for (const key of ['cardRecurring', 'expenseRecurring', 'invoiceLinks', 'investments', 'exchanges']) if (state[key] !== undefined && !Array.isArray(state[key])) throw new Error(`A lista ${key} está inválida.`);
  const investmentOperations=list(state.investmentOperations??[],'operações de investimentos').map(item=>{
    const kind=item.kind;
    if(!['compra','venda','dividendo'].includes(String(kind))||!['BRL','USD'].includes(String(item.currency)))throw new Error('Há operações de investimento com tipo ou moeda inválidos.');
    const accountId=item.accountId===undefined?undefined:requiredText(item.accountId);
    if(accountId&&!accountIds.has(accountId))throw new Error('Há operações ligadas a contas de investimento ausentes.');
    const quantity=Number(item.quantity),fxRateToBrl=Number(item.fxRateToBrl),amountCents=amount(item.amountCents),feeCents=amount(item.feeCents);
    if(!Number.isFinite(quantity)||quantity<0||quantity>0&&(kind==='dividendo')||kind!=='dividendo'&&quantity<=0||!Number.isFinite(fxRateToBrl)||fxRateToBrl<=0||item.currency==='BRL'&&fxRateToBrl!==1||amountCents<=0||feeCents<0||feeCents>=amountCents)throw new Error('Há valores de operações de investimento inválidos.');
    if(kind==='dividendo'&&!['dividendo','jcp','rendimento','outro'].includes(String(item.dividendType)))throw new Error('Há proventos com categoria inválida.');
    const operationDate=date(item.date);
    if(state.balanceDate&&operationDate<date(state.balanceDate))throw new Error('Há operações anteriores ao saldo-base, que poderiam duplicar posições.');
    return {id:requiredText(item.id),kind,date:operationDate,broker:requiredText(item.broker),accountId,ticker:requiredText(item.ticker).toLocaleUpperCase('pt-BR'),name:requiredText(item.name),assetType:requiredText(item.assetType),quantity,amountCents,feeCents,currency:item.currency,fxRateToBrl,dividendType:item.dividendType as 'dividendo'|'jcp'|'rendimento'|'outro'|undefined,notes:item.notes===undefined?undefined:text(item.notes,200),cashApplied:item.cashApplied===true};
  });
  unique(investmentOperations);
  const investmentQuotes=list(state.investmentQuotes??[],'cotações de investimentos').map(item=>{
    if(!['BRL','USD'].includes(String(item.currency))||typeof item.price!=='number'||!Number.isFinite(item.price)||item.price<=0||(item.currency==='USD'&&(typeof item.fxRateToBrl!=='number'||!Number.isFinite(item.fxRateToBrl)||item.fxRateToBrl<=0)))throw new Error('Há cotações de investimento inválidas.');
    const marketTime=item.marketTime===undefined?undefined:dateTime(item.marketTime);
    return {ticker:requiredText(item.ticker).toLocaleUpperCase('pt-BR'),price:item.price,currency:item.currency as 'BRL'|'USD',fxRateToBrl:item.currency==='USD'?item.fxRateToBrl as number:undefined,fetchedAt:dateTime(item.fetchedAt),marketTime};
  });
  if(new Set(investmentQuotes.map(item=>item.ticker)).size!==investmentQuotes.length)throw new Error('Há cotações de ativos duplicadas.');
  const statementImports=list(state.statementImports??[],'extratos importados').map(batch=>{
    const accountId=requiredText(batch.accountId);if(!accountIds.has(accountId))throw new Error('Há extratos vinculados a contas ausentes.');
    if(!Array.isArray(batch.rows)||batch.rows.length>5000)throw new Error('Há um extrato com quantidade de linhas inválida.');
    const importedAt=dateTime(batch.importedAt);const startDate=date(batch.startDate);const endDate=date(batch.endDate);
    const lines=batch.rows.map(value=>{
      const line=row(value);const signedCents=amount(line.signedCents);if(signedCents===0)throw new Error('Há um lançamento de extrato com valor zero.');
      const matchedMovementId=line.matchedMovementId===undefined?undefined:requiredText(line.matchedMovementId);
      const matchedTransferId=line.matchedTransferId===undefined?undefined:requiredText(line.matchedTransferId);
      if(matchedMovementId&&matchedTransferId)throw new Error('Há um item do extrato vinculado duas vezes.');
      return {id:requiredText(line.id),date:date(line.date),description:requiredText(line.description),signedCents,matchedMovementId,matchedTransferId};
    });
    unique(lines);
    return {id:requiredText(batch.id),accountId,sourceName:requiredText(batch.sourceName),fingerprint:requiredText(batch.fingerprint),importedAt,startDate,endDate,rows:lines};
  });
  unique(statementImports);
  const reconciledTargets=new Set<string>();
  for(const batch of statementImports)for(const line of batch.rows){
    if(line.matchedMovementId){const movement=movements.find(item=>item.id===line.matchedMovementId);if(!movement||movement.accountId!==batch.accountId||movement.status!=='pago')throw new Error('Há itens de extrato vinculados a lançamentos inválidos.');const key=`movement:${movement.id}`;if(reconciledTargets.has(key))throw new Error('Um lançamento foi conciliado mais de uma vez.');reconciledTargets.add(key);}
    if(line.matchedTransferId){const transfer=transfers.find(item=>item.id===line.matchedTransferId);if(!transfer||transfer.status!=='pago'||transfer.fromId!==batch.accountId&&transfer.toId!==batch.accountId)throw new Error('Há itens de extrato vinculados a transferências inválidas.');const key=`transfer:${transfer.id}:${batch.accountId}`;if(reconciledTargets.has(key))throw new Error('Uma transferência foi conciliada mais de uma vez na mesma conta.');reconciledTargets.add(key);}
  }
  const financialGoals=list(state.financialGoals??[],'metas financeiras').map(item=>{
    const targetCents=amount(item.targetCents),currentCents=amount(item.currentCents);
    if(targetCents<=0||currentCents<0||currentCents>targetCents)throw new Error('Há metas financeiras com valores inválidos.');
    const monthlyContributionCents=item.monthlyContributionCents===undefined?undefined:amount(item.monthlyContributionCents);
    if(monthlyContributionCents!==undefined&&monthlyContributionCents<0)throw new Error('Há aportes mensais planejados inválidos.');
    return {id:requiredText(item.id),title:requiredText(item.title),targetCents,currentCents,targetDate:item.targetDate===undefined?undefined:date(item.targetDate),monthlyContributionCents,createdAt:dateTime(item.createdAt)};
  });
  unique(financialGoals);
  let financialAllocationPlan:FinanceData['financialAllocationPlan'];
  if(state.financialAllocationPlan!==undefined){const plan=row(state.financialAllocationPlan),percentages=row(plan.percentages);const keys=['essential','important','flexible','reserve','goals','investments'] as const;const values=Object.fromEntries(keys.map(key=>{const value=percentages[key];if(!Number.isInteger(value)||Number(value)<0||Number(value)>100)throw new Error('A divisão planejada contém percentuais inválidos.');return [key,Number(value)];})) as Record<typeof keys[number],number>;if(Object.values(values).reduce((sum,value)=>sum+value,0)!==100)throw new Error('A divisão planejada precisa totalizar 100%.');financialAllocationPlan={percentages:values,updatedAt:dateTime(plan.updatedAt)};}
  return { ...state, accounts, movements, transfers, cards, charges, expenseRecurring, investmentOperations, investmentQuotes, statementImports, financialGoals, financialAllocationPlan, imported: typeof state.imported === 'boolean' ? state.imported : true } as unknown as FinanceData;
}

export function validateFinanceSnapshot(value: unknown): FinanceData {
  return validateFinance(row(value));
}

export function parseAppBackup(raw: string): AppBackup {
  const root = row(JSON.parse(raw));
  if (root.format !== 'tuudo.app.backup' || root.version !== 1) throw new Error('Este arquivo não é um backup completo do TUUDO compatível.');
  const tables = row(root.tables);
  if (!Array.isArray(tables.tasks) || !Array.isArray(tables.category_budgets) || tables.tasks.length > 50000 || tables.category_budgets.length > 50000) throw new Error('O arquivo não contém todas as tabelas esperadas.');
  const tasks = tables.tasks.map(value => {
    const item = row(value);
    const title = text(item.title, 160).trim();
    if (!title || typeof item.done !== 'boolean' || !Number.isSafeInteger(item.version) || Number(item.version) < 0) throw new Error('Há tarefas inválidas no arquivo.');
    return { id: uuid(item.id), title, done: item.done, version: Number(item.version), created_at: dateTime(item.created_at), updated_at: dateTime(item.updated_at) };
  });
  if (new Set(tasks.map(item => item.id)).size !== tasks.length) throw new Error('Há tarefas duplicadas no arquivo.');
  const budgets = tables.category_budgets.map(value => {
    const item = row(value);
    const month = text(item.month, 10), category = text(item.category, 120).trim();
    const currency = item.currency ?? 'BRL';
    if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(month) || !category || !['BRL', 'USD'].includes(String(currency)) || !Number.isSafeInteger(item.limit_cents) || Number(item.limit_cents) < 0 || Number(item.limit_cents) > 100000000000) throw new Error('Há limites de orçamento inválidos no arquivo.');
    return { id: uuid(item.id), month, currency: currency as 'BRL' | 'USD', category, limit_cents: Number(item.limit_cents), created_at: dateTime(item.created_at), updated_at: dateTime(item.updated_at) };
  });
  if (new Set(budgets.map(item => item.id)).size !== budgets.length) throw new Error('Há limites duplicados no arquivo.');
  if (new Set(budgets.map(item => `${item.month}:${item.currency}:${item.category.toLocaleLowerCase('pt-BR')}`)).size !== budgets.length) throw new Error('Há categorias de orçamento repetidas no arquivo.');
  let finance_snapshot: AppBackup['tables']['finance_snapshot'] = null;
  if (tables.finance_snapshot !== null) {
    const snapshot = row(tables.finance_snapshot);
    if (snapshot.schema_version !== 1) throw new Error('A versão dos dados financeiros não é compatível.');
    const state = validateFinance(row(snapshot.state));
    finance_snapshot = { schema_version: 1, state, updated_at: dateTime(snapshot.updated_at) };
  }
  const rawPreferences = tables.finance_notification_preferences === undefined
    ? null
    : row(tables.finance_notification_preferences);
  const daysAhead = Number(rawPreferences?.days_ahead ?? defaultDueAlertPreferences.daysAhead);
  if (![3, 7, 14, 30].includes(daysAhead)) throw new Error('A antecedência dos lembretes é inválida.');
  const budgetAlertsEnabled = rawPreferences?.budget_alerts_enabled === undefined ? false : rawPreferences.budget_alerts_enabled;
  const budgetTelegramEnabled = rawPreferences?.budget_telegram_enabled === undefined ? false : rawPreferences.budget_telegram_enabled;
  const budgetAlertThreshold = Number(rawPreferences?.budget_alert_threshold ?? 80);
  if (typeof budgetAlertsEnabled !== 'boolean' || typeof budgetTelegramEnabled !== 'boolean' || ![80, 90, 100].includes(budgetAlertThreshold)) throw new Error('A configuração dos alertas de orçamento é inválida.');
  const idList = (value: unknown, field: string): string[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > 50000 || value.some(item => typeof item !== 'string' || item.length > 200)) throw new Error(`A lista de ${field} dos lembretes é inválida.`);
    return [...new Set(value as string[])];
  };
  const finance_notification_preferences = {
    days_ahead: daysAhead as 3 | 7 | 14 | 30,
    excluded_account_ids: idList(rawPreferences?.excluded_account_ids, 'contas'),
    excluded_card_ids: idList(rawPreferences?.excluded_card_ids, 'cartões'),
    budget_alerts_enabled: budgetAlertsEnabled,
    budget_alert_threshold: budgetAlertThreshold as 80 | 90 | 100,
    budget_telegram_enabled: budgetTelegramEnabled,
    updated_at: rawPreferences ? dateTime(rawPreferences.updated_at) : new Date().toISOString(),
  };
  const plansSource=tables.training_plans===undefined?[]:tables.training_plans;
  if(!Array.isArray(plansSource)||plansSource.length>1)throw new Error('A lista de planejamentos de treino está inválida.');
  const training_plans=plansSource.map(value=>{
    const item=row(value);
    if(item.schema_version!==1)throw new Error('A versão do planejamento de treino não é compatível.');
    const state=validateTrainingPlan(item.state);
    const cleanState:TrainingPlan={schema_version:1,split:state.split,generatedAt:dateTime(state.generatedAt),profile:{goal:state.profile.goal,weightKg:state.profile.weightKg,heightCm:state.profile.heightCm,frequency:state.profile.frequency,weekdays:[...state.profile.weekdays],setup:state.profile.setup,focus:[...state.profile.focus],experience:state.profile.experience,limitations:state.profile.limitations,equipment:state.profile.equipment?[...state.profile.equipment]:undefined,excludedExercises:state.profile.excludedExercises?[...state.profile.excludedExercises]:undefined,minutes:state.profile.minutes},days:state.days.map(day=>({weekday:day.weekday,title:day.title,focus:[...day.focus],exercises:day.exercises.map(exercise=>({name:exercise.name,focus:exercise.focus,sets:exercise.sets,reps:exercise.reps,restSeconds:exercise.restSeconds,loadKg:exercise.loadKg}))}))};
    cleanState.sessions=state.sessions?structuredClone(state.sessions):undefined;cleanState.targets=state.targets?structuredClone(state.targets):undefined;cleanState.cardio=state.cardio?structuredClone(state.cardio):undefined;cleanState.measures=state.measures?structuredClone(state.measures):undefined;cleanState.workoutReminders=state.workoutReminders;
    return {id:uuid(item.id),schema_version:1 as const,state:cleanState,created_at:dateTime(item.created_at),updated_at:dateTime(item.updated_at)};
  });
  if(new Set(training_plans.map(item=>item.id)).size!==training_plans.length)throw new Error('Há planejamentos de treino duplicados no arquivo.');
  const eventsSource=tables.agenda_events===undefined?[]:tables.agenda_events;
  if(!Array.isArray(eventsSource)||eventsSource.length>50000)throw new Error('A lista de compromissos da Agenda está inválida.');
  const agenda_events=eventsSource.map(value=>{const item=row(value),title=text(item.title,120).trim(),notes=text(item.notes??'',500),duration=Number(item.duration_minutes),reminder=item.reminder_minutes===null||item.reminder_minutes===undefined?null:Number(item.reminder_minutes);if(!title||!Number.isInteger(duration)||duration<5||duration>1440||reminder!==null&&![0,5,15,30,60].includes(reminder))throw new Error('Há compromissos inválidos no arquivo.');return {id:uuid(item.id),title,notes,starts_at:dateTime(item.starts_at),duration_minutes:duration,reminder_minutes:reminder,created_at:dateTime(item.created_at),updated_at:dateTime(item.updated_at)};});
  if(new Set(agenda_events.map(item=>item.id)).size!==agenda_events.length)throw new Error('Há compromissos duplicados no arquivo.');
  let offshore_snapshot: BackupOffshoreTracking | null | undefined;
  if (tables.offshore_snapshot !== undefined) {
    if (tables.offshore_snapshot === null) offshore_snapshot = null;
    else {
      const item = row(tables.offshore_snapshot);
      if (item.schema_version !== 1) throw new Error('A versão dos dados de embarque não é compatível.');
      const state = row(item.state);
      if (!Array.isArray(state.cycles) || !Array.isArray(state.courses) || !Array.isArray(state.overtime)) throw new Error('Os dados de embarque estão incompletos.');
      offshore_snapshot = { schema_version: 1, state: normalizeOffshoreTracking(state), updated_at: dateTime(item.updated_at) };
    }
  }
  let water_preferences:BackupWaterPreference|null=null;
  if(tables.water_preferences!==undefined&&tables.water_preferences!==null){const item=row(tables.water_preferences);const target_ml=Number(item.target_ml),interval_minutes=Number(item.interval_minutes);const start_time=text(item.start_time,8),end_time=text(item.end_time,8);if(typeof item.enabled!=='boolean'||!Number.isInteger(target_ml)||target_ml<250||target_ml>10000||![30,45,60,90,120,180].includes(interval_minutes)||!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(start_time)||!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(end_time)||start_time>=end_time)throw new Error('As preferências de água do arquivo são inválidas.');water_preferences={enabled:item.enabled,target_ml,interval_minutes,start_time:start_time.slice(0,5),end_time:end_time.slice(0,5),updated_at:dateTime(item.updated_at)};}
  const waterIntakesSource=tables.water_intakes===undefined?[]:tables.water_intakes;if(!Array.isArray(waterIntakesSource)||waterIntakesSource.length>50000)throw new Error('A lista de consumos de água ultrapassa o limite permitido.');const water_intakes=waterIntakesSource.map(value=>{const item=row(value),amount_ml=Number(item.amount_ml);if(!Number.isInteger(amount_ml)||amount_ml<50||amount_ml>2000)throw new Error('Há um registro de água com volume inválido.');return{id:uuid(item.id),amount_ml,consumed_at:dateTime(item.consumed_at),created_at:dateTime(item.created_at)};});if(new Set(water_intakes.map(item=>item.id)).size!==water_intakes.length)throw new Error('Há identificadores de consumo de água duplicados.');
  let shift_planner_state:BackupShiftPlanner|null=null;
  if(tables.shift_planner_state!==undefined&&tables.shift_planner_state!==null){const item=row(tables.shift_planner_state);if(!isShiftPlannerData(item.state))throw new Error('Os dados de escalas estão incompletos.');const state=item.state;const ids=(values:{id:string}[])=>new Set(values.map(value=>value.id));const profileIds=ids(state.profiles),typeIds=ids(state.types),ruleIds=ids(state.rules);if(state.profiles.length>30||state.types.length>100||state.rules.length>100||state.events.length>20000||state.overrides.length>20000)throw new Error('O arquivo contém dados de escala acima do limite.');for(const profile of state.profiles)if(typeof profile.id!=='string'||!profile.id||text(profile.name,50).trim()===''||!/^#[0-9a-f]{6}$/i.test(profile.color))throw new Error('Há calendários de escala inválidos.');for(const type of state.types)if(typeof type.id!=='string'||!type.id||!profileIds.has(type.profileId)||text(type.name,40).trim()===''||!/^#[0-9a-f]{6}$/i.test(type.color))throw new Error('Há tipos de escala inválidos.');for(const rule of state.rules)if(typeof rule.id!=='string'||!rule.id||!profileIds.has(rule.profileId)||text(rule.name,80).trim()===''||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rule.startsOn)||rule.endsOn!==null&&(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rule.endsOn)||rule.endsOn<rule.startsOn)||!Array.isArray(rule.phases)||!rule.phases.length||rule.phases.length>30||rule.phases.some(phase=>!typeIds.has(phase.typeId)||!Number.isInteger(phase.days)||phase.days<1||phase.days>90))throw new Error('Há regras de escala inválidas.');for(const event of state.events)if(typeof event.id!=='string'||!profileIds.has(event.profileId)||!typeIds.has(event.typeId)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(event.date)||typeof event.notes!=='string'||event.notes.length>200)throw new Error('Há eventos de escala inválidos.');for(const entry of state.overrides)if(typeof entry.id!=='string'||!ruleIds.has(entry.ruleId)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(entry.date)||entry.typeId!==null&&!typeIds.has(entry.typeId)||typeof entry.notes!=='string'||typeof entry.cancelled!=='boolean')throw new Error('Há exceções de escala inválidas.');shift_planner_state={state,updated_at:dateTime(item.updated_at)};}
  let english_study:BackupEnglishStudy|null|undefined;
  if(tables.english_study!==undefined){if(tables.english_study===null)english_study=null;else{const item=row(tables.english_study);if(item.schema_version!==1)throw new Error('A versão do módulo de inglês não é compatível.');const raw=row(item.state);const state=normalizeEnglishStudy(raw);const validLessons=new Set(englishLessons.map(lesson=>lesson.id)),validPhrases=new Set(englishLessons.flatMap(lesson=>lesson.phrases.map(phrase=>phrase.id)));if(!Array.isArray(raw.completedLessonIds)||raw.completedLessonIds.length>englishLessons.length||raw.completedLessonIds.some(id=>typeof id!=='string'||!validLessons.has(id))||!Array.isArray(raw.knownPhraseIds)||raw.knownPhraseIds.length>1000||raw.knownPhraseIds.some(id=>typeof id!=='string'||!validPhrases.has(id))||!Array.isArray(raw.studyDates)||raw.studyDates.length>5000||raw.studyDates.some(date=>typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)))throw new Error('O progresso do módulo de inglês está incompleto.');english_study={schema_version:1,state,updated_at:dateTime(item.updated_at)};}}
  return { format: 'tuudo.app.backup', version: 1, exported_at: dateTime(root.exported_at), tables: { tasks, category_budgets: budgets, finance_snapshot, finance_notification_preferences, training_plans, agenda_events, offshore_snapshot,water_preferences,water_intakes,shift_planner_state,english_study } };
}
