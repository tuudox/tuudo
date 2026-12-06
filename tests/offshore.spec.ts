import { test, expect } from '@playwright/test';
import { importFinzenBackup, courseValidity, cycleDays, hasOverlappingOffshoreCycle, normalizeOffshoreTracking, offshoreYearStats } from '../src/features/offshore/offshore-data';
import { parseAppBackup } from '../src/features/data/backup';

test('importa ciclos e certificados do formato de backup FinZen', () => {
  const state = importFinzenBackup({ dados: {
    offshore_cycles: [{ id: 'cycle-1', data_embarque: '2026-09-29', data_desembarque: '2026-10-14', plataforma: 'P-77', empresa: 'Petrobras', contrato: 'OS-1', regime: '14x21', status: 'concluido', observacoes: '' }],
    offshore_overtime: [],
    certifications: [{ id: 'course-1', nome: 'HUET', numero: 'H-1', entidade: 'OPITO', data_emissao: '2024-06-28', data_vencimento: '2030-06-28', alerta_dias: 90, notif_email: false, observacoes: '', arquivo_url: '' }],
  } });
  expect(state.cycles[0]).toMatchObject({ id: 'cycle-1', platform: 'P-77', embarkDate: '2026-09-29', disembarkDate: '2026-10-14', status: 'concluido' });
  expect(state.courses[0]).toMatchObject({ id: 'course-1', name: 'HUET', issuer: 'OPITO', expiryDate: '2030-06-28' });
  expect(cycleDays(state.cycles[0], '2026-10-20')).toBe(15);
});

test('calcula os dias do ano e o vencimento do curso', () => {
  const state = importFinzenBackup({ dados: {
    offshore_cycles: [{ id: 'cycle-1', data_embarque: '2026-09-29', data_desembarque: '2026-10-14', plataforma: 'P-77', status: 'concluido' }],
    offshore_overtime: [], certifications: [],
  } });
  expect(offshoreYearStats(state, 2026)).toMatchObject({ daysOffshore: 15, completedCycles: 1 });
  expect(courseValidity({ id: 'course', name: 'NR-10', code: '', issuer: '', issueDate: '', expiryDate: '2026-10-01', alertDays: 90, emailNotifications: false, documentUrl: '', notes: '' }, '2026-10-20')).toMatchObject({ status: 'expired', remainingDays: -19 });
});

test('backup TUUDO preserva dados de embarques', () => {
  const backup = {
    format: 'tuudo.app.backup', version: 1, exported_at: '2026-10-20T12:00:00.000Z',
    tables: {
      tasks: [], category_budgets: [], finance_snapshot: null,
      finance_notification_preferences: { days_ahead: 7, excluded_account_ids: [], excluded_card_ids: [], updated_at: '2026-10-20T12:00:00.000Z' },
      training_plans: [], agenda_events: [],
      offshore_snapshot: { schema_version: 1, state: { cycles: [], courses: [], overtime: [] }, updated_at: '2026-10-20T12:00:00.000Z' },
    },
  };
  expect(parseAppBackup(JSON.stringify(backup)).tables.offshore_snapshot?.state).toEqual({ cycles: [], courses: [], overtime: [], planItems: [] });
});

test('descarta datas impossíveis, rejeita sobreposição e não duplica dias anuais',()=>{
  const normalized=normalizeOffshoreTracking({cycles:[
    {id:'bad-date',embarkDate:'2026-02-31',disembarkDate:'2026-03-03',platform:'P-1',status:'concluido'},
    {id:'reversed',embarkDate:'2026-04-05',disembarkDate:'2026-04-01',platform:'P-2',status:'concluido'},
    {id:'one',embarkDate:'2026-03-01',disembarkDate:'2026-03-05',platform:'P-3',status:'concluido'},
    {id:'two',embarkDate:'2026-03-04',disembarkDate:'2026-03-08',platform:'P-4',status:'concluido'},
  ],courses:[],overtime:[]});
  expect(normalized.cycles.map(cycle=>cycle.id)).toEqual(['one','two']);
  expect(offshoreYearStats(normalized,2026).daysOffshore).toBe(7);
  expect(hasOverlappingOffshoreCycle(normalized.cycles,{embarkDate:'2026-03-07',disembarkDate:'2026-03-10',platform:'P-5',company:'',contract:'',rotation:'14x21',status:'concluido',notes:''})).toBe(true);
});
