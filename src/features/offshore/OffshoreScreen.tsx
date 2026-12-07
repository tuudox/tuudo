import { useMemo, useState, type FormEvent } from 'react';
import { Anchor, CalendarDays, Check, Clock3, PencilLine, Plus, Ship, Trash2, X } from 'lucide-react';
import type { OffshoreCourse, OffshoreCycle, OffshoreOvertime } from './offshore-data';
import { courseValidity, createOffshoreCourse, createOffshoreCycle, createOffshoreOvertime, cycleDays, hasOverlappingOffshoreCycle, isValidOffshoreDate, offshoreYearStats } from './offshore-data';
import { useOffshoreTracking } from './useOffshoreTracking';
import './offshore.css';

type Props = { userId?: string };
type CycleDraft = Omit<OffshoreCycle, 'id'>;
type CourseDraft = Omit<OffshoreCourse, 'id'>;
type OvertimeDraft = Omit<OffshoreOvertime, 'id'>;
const dateToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const blankCycle = (): CycleDraft => ({ embarkDate: dateToday(), disembarkDate: '', platform: '', company: 'Petrobras', contract: '', rotation: '14x21', status: 'planejado', notes: '' });
const blankCourse = (): CourseDraft => ({ name: '', code: '', issuer: '', issueDate: '', expiryDate: '', alertDays: 90, documentUrl: '', notes: '' });
const blankOvertime = (): OvertimeDraft => ({ cycleId: '', date: dateToday(), hours: 1, kind: 'extra', notes: '' });
const dateLabel = (value: string) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)) : 'Em andamento';

export function OffshoreScreen({ userId }: Props) {
  const { state, update, status, error, retry, conflictVersions, resolveConflict } = useOffshoreTracking(userId);
  const [currentYear] = useState(() => new Date().getFullYear());
  const [cycleForm, setCycleForm] = useState<CycleDraft | null>(null);
  const [editingCycle, setEditingCycle] = useState<string>();
  const [courseForm, setCourseForm] = useState<CourseDraft | null>(null);
  const [editingCourse, setEditingCourse] = useState<string>();
  const [overtimeForm, setOvertimeForm] = useState<OvertimeDraft | null>(null);
  const [planTitle, setPlanTitle] = useState('');
  const [planCycleId, setPlanCycleId] = useState('');
  const [planDueDate, setPlanDueDate] = useState('');
  const [formError, setFormError] = useState('');
  const [cycleLimit,setCycleLimit]=useState(20),[courseLimit,setCourseLimit]=useState(20),[overtimeLimit,setOvertimeLimit]=useState(20);
  const yearStats = useMemo(() => offshoreYearStats(state,currentYear), [state,currentYear]);
  const platformHistory = useMemo(() => {
    const groups = new Map<string, { company: string; count: number; days: number; last: string }>();
    state.cycles.filter(item => item.status !== 'planejado').forEach(item => {
      const key = item.platform.trim(); const current = groups.get(key) || { company: item.company, count: 0, days: 0, last: '' };
      current.count += 1; current.days += cycleDays(item);
      if (item.embarkDate > current.last) current.last = item.embarkDate;
      groups.set(key, current);
    });
    return [...groups.entries()].sort((a,b) => b[1].days - a[1].days);
  }, [state]);

  function saveCycle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFormError('');
    if (!cycleForm?.platform.trim() || !isValidOffshoreDate(cycleForm.embarkDate) || cycleForm.disembarkDate && (!isValidOffshoreDate(cycleForm.disembarkDate) || cycleForm.disembarkDate < cycleForm.embarkDate) || cycleForm.status === 'concluido' && (!cycleForm.disembarkDate || cycleForm.disembarkDate > dateToday()) || cycleForm.status === 'embarcado' && cycleForm.embarkDate > dateToday()) { setFormError('Confira a plataforma, o desembarque e as datas do ciclo.'); return; }
    if (hasOverlappingOffshoreCycle(state.cycles, cycleForm, editingCycle)) { setFormError('Esse período cruza outro embarque registrado. Revise as datas.'); return; }
    const edited = editingCycle;
    const cycle = edited ? { ...cycleForm, id: edited } : createOffshoreCycle(cycleForm);
    update({ ...state, cycles: edited ? state.cycles.map(item => item.id === edited ? cycle : item) : [cycle, ...state.cycles] });
    setCycleForm(null); setEditingCycle(undefined);
  }
  function editCycle(item: OffshoreCycle) { setCycleForm({ ...item }); setEditingCycle(item.id); setFormError(''); }
  function deleteCycle(item: OffshoreCycle) {
    if (!window.confirm(`Excluir o embarque para ${item.platform}?`)) return;
    update({ ...state, cycles: state.cycles.filter(row => row.id !== item.id), overtime: state.overtime.map(row => row.cycleId === item.id ? { ...row, cycleId: '' } : row) });
  }
  function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFormError('');
    if (!courseForm?.name.trim() || !isValidOffshoreDate(courseForm.expiryDate) || courseForm.issueDate && (!isValidOffshoreDate(courseForm.issueDate) || courseForm.issueDate > courseForm.expiryDate)) { setFormError('Informe o nome do curso e confira as datas.'); return; }
    const edited = editingCourse;
    const course = edited ? { ...courseForm, id: edited } : createOffshoreCourse(courseForm);
    update({ ...state, courses: edited ? state.courses.map(item => item.id === edited ? course : item) : [course, ...state.courses] });
    setCourseForm(null); setEditingCourse(undefined);
  }
  function editCourse(item: OffshoreCourse) { setCourseForm({ ...item }); setEditingCourse(item.id); setFormError(''); }
  function deleteCourse(item: OffshoreCourse) {
    if (!window.confirm(`Excluir o curso “${item.name}”?`)) return;
    update({ ...state, courses: state.courses.filter(row => row.id !== item.id) });
  }
  function saveOvertime(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFormError('');
    if (!overtimeForm || !Number.isFinite(overtimeForm.hours) || overtimeForm.hours <= 0 || overtimeForm.hours > 24) { setFormError('Informe uma quantidade de horas entre 0 e 24.'); return; }
    update({ ...state, overtime: [createOffshoreOvertime(overtimeForm), ...state.overtime] });
    setOvertimeForm(null);
  }

  function addPlanItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = planTitle.trim();
    if (!title) { setFormError('Informe o título da tarefa para adicioná-la ao plano.'); return; }
    setFormError('');
    update({ ...state, planItems: [{ id: crypto.randomUUID(), cycleId: planCycleId, title: title.slice(0, 140), dueDate: isValidOffshoreDate(planDueDate) ? planDueDate : '', done: false }, ...state.planItems] });
    setPlanTitle(''); setPlanDueDate('');
  }
  function addStarterChecklist() {
    const existing = new Set(state.planItems.map(item => item.title.toLocaleLowerCase('pt-BR')));
    const titles = ['Conferir validade dos cursos e certificações', 'Separar documentos e identificação', 'Confirmar datas e logística do embarque', 'Organizar itens pessoais e medicamentos de uso habitual'];
    const additions = titles.filter(title => !existing.has(title.toLocaleLowerCase('pt-BR'))).map(title => ({ id: crypto.randomUUID(), cycleId: nextCycle?.id || '', title, dueDate: nextCycle?.embarkDate || '', done: false }));
    if (additions.length) update({ ...state, planItems: [...additions, ...state.planItems] });
  }

  const sortedCycles = [...state.cycles].sort((a,b) => b.embarkDate.localeCompare(a.embarkDate));
  const sortedCourses = [...state.courses].sort((a,b) => courseValidity(a).remainingDays - courseValidity(b).remainingDays);
  const sortedOvertime = [...state.overtime].sort((a,b) => b.date.localeCompare(a.date));
  const nextCycle = state.cycles.filter(item => item.status === 'planejado' && item.embarkDate >= dateToday()).sort((a,b) => a.embarkDate.localeCompare(b.embarkDate))[0];
  const sortedPlanItems = [...state.planItems].sort((a,b) => Number(a.done) - Number(b.done) || (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));

  return <div className="offshore-screen">
    <section className="offshore-hero panel"><div><span className="eyebrow">TRABALHO · ROTINA OFFSHORE</span><h2>Embarques e cursos</h2><p>Acompanhe seus ciclos, plataformas e certificações em um só lugar.</p></div><span className="offshore-hero-icon"><Ship size={30}/></span></section>
    {status === 'loading' && <p className="offshore-feedback" role="status">Carregando seus registros…</p>}
    {error && <div className="offshore-feedback offshore-error" role="alert"><span>{error}</span>{!conflictVersions&&<button type="button" className="capture" onClick={retry}>Tentar novamente</button>}</div>}
    {conflictVersions&&<section className="panel offshore-conflict" aria-labelledby="offshore-conflict-title"><h2 id="offshore-conflict-title">Compare seus embarques</h2><p>Escolha qual versão manter. A comparação mostra quantos registros existem em cada aparelho.</p><div className="offshore-conflict-grid"><strong>Tipo de registro</strong><strong>Neste aparelho</strong><strong>Versão salva</strong><span>Ciclos</span><b>{conflictVersions.local.cycles.length}</b><b>{conflictVersions.remote.cycles.length}</b><span>Cursos</span><b>{conflictVersions.local.courses.length}</b><b>{conflictVersions.remote.courses.length}</b><span>Horas extras</span><b>{conflictVersions.local.overtime.length}</b><b>{conflictVersions.remote.overtime.length}</b><span>Itens do plano</span><b>{conflictVersions.local.planItems.length}</b><b>{conflictVersions.remote.planItems.length}</b></div><div className="offshore-conflict-actions"><button type="button" className="capture" onClick={()=>resolveConflict('local')}>Manter este aparelho</button><button type="button" className="primary" onClick={()=>resolveConflict('remote')}>Usar versão salva</button></div></section>}
    {status !== 'loading' && <>
      <section className="offshore-stats" aria-label="Resumo do ano">
        <article><span>DIAS EMBARCADOS · {currentYear}</span><strong>{yearStats.daysOffshore}<small>d</small></strong></article>
        <article><span>DIAS EM CASA · ANO</span><strong>{yearStats.daysAtHome}<small>d</small></strong></article>
        <article><span>CICLOS CONCLUÍDOS</span><strong>{yearStats.completedCycles}</strong></article>
        <article><span>HE DO CICLO ATUAL</span><strong>{yearStats.currentExtraHours.toLocaleString('pt-BR')}<small>h</small></strong></article>
      </section>

      <section className="panel offshore-panel" aria-labelledby="offshore-planner-title">
        <div className="offshore-section-heading"><div><h3 id="offshore-planner-title">Planejador de ciclo</h3><p>{nextCycle ? `Preparação para ${nextCycle.platform} · embarque em ${dateLabel(nextCycle.embarkDate)}.` : 'Organize compromissos e preparação para os próximos embarques.'}</p></div><CalendarDays size={22} className="offshore-planner-icon" aria-hidden="true"/></div>
        <form className="offshore-plan-form" onSubmit={addPlanItem}>
          <label className="offshore-plan-title">Nova tarefa<input value={planTitle} maxLength={140} onChange={event => { setPlanTitle(event.target.value); setFormError(''); }} placeholder="Ex.: confirmar transporte" required /></label>
          <label>Ciclo<select value={planCycleId} onChange={event => setPlanCycleId(event.target.value)}><option value="">Sem ciclo</option>{[...state.cycles].sort((a,b) => b.embarkDate.localeCompare(a.embarkDate)).map(cycle => <option key={cycle.id} value={cycle.id}>{cycle.platform} · {dateLabel(cycle.embarkDate)}</option>)}</select></label>
          <label>Prazo<input type="date" value={planDueDate} onChange={event => setPlanDueDate(event.target.value)} /></label>
          <button type="submit" className="offshore-add" aria-label="Adicionar tarefa"><Plus size={18}/></button>
        </form>
        {formError && !cycleForm && !courseForm && !overtimeForm && <p className="offshore-form-error" role="alert">{formError}</p>}
        {!state.planItems.length && <div className="offshore-plan-empty"><span>Monte uma lista de preparação e acompanhe o que falta antes de embarcar.</span><button type="button" className="capture" onClick={addStarterChecklist}>Criar checklist pré-embarque</button></div>}
        {sortedPlanItems.length > 0 && <div className="offshore-plan-list">{sortedPlanItems.map(item => {
          const cycle = state.cycles.find(row => row.id === item.cycleId);
          const overdue = !item.done && item.dueDate && item.dueDate < dateToday();
          return <article key={item.id} className={item.done ? 'done' : ''}>
            <button type="button" className="offshore-plan-check" aria-label={item.done ? `Reabrir ${item.title}` : `Concluir ${item.title}`} onClick={() => update({ ...state, planItems: state.planItems.map(row => row.id === item.id ? { ...row, done: !row.done } : row) })}>{item.done && <Check size={15}/>}</button>
            <div><b>{item.title}</b><span>{[cycle?.platform, item.dueDate ? `${overdue ? 'Atrasada · ' : 'Prazo · '}${dateLabel(item.dueDate)}` : 'Sem prazo'].filter(Boolean).join(' · ')}</span></div>
            <button type="button" aria-label={`Excluir ${item.title}`} onClick={() => update({ ...state, planItems: state.planItems.filter(row => row.id !== item.id) })}><Trash2 size={16}/></button>
          </article>;
        })}</div>}
        {sortedPlanItems.length > 0 && <button type="button" className="offshore-plan-template" onClick={addStarterChecklist}>Adicionar itens do checklist pré-embarque</button>}
      </section>

      <section className="panel offshore-panel" aria-labelledby="offshore-cycles-title">
        <div className="offshore-section-heading"><div><h3 id="offshore-cycles-title">Ciclos de embarque</h3><p>Datas, plataforma, empresa e regime de trabalho.</p></div><button type="button" className="offshore-add" aria-label="Adicionar embarque" onClick={() => { setEditingCycle(undefined); setCycleForm(blankCycle()); setFormError(''); }}><Plus size={19}/></button></div>
        {cycleForm && <form className="offshore-form" onSubmit={saveCycle}><div className="offshore-form-heading"><h4>{editingCycle ? 'Editar embarque' : 'Novo embarque'}</h4><button type="button" className="offshore-close" aria-label="Cancelar edição" onClick={() => { setCycleForm(null); setEditingCycle(undefined); setFormError(''); }}><X size={18}/></button></div>
          <div className="offshore-form-grid"><label>Embarque<input type="date" required value={cycleForm.embarkDate} onChange={e => setCycleForm({ ...cycleForm, embarkDate: e.target.value })}/></label><label>Desembarque<input type="date" value={cycleForm.disembarkDate} onChange={e => setCycleForm({ ...cycleForm, disembarkDate: e.target.value, status: e.target.value ? 'concluido' : cycleForm.status })}/></label><label>Plataforma / local<input required maxLength={100} value={cycleForm.platform} onChange={e => setCycleForm({ ...cycleForm, platform: e.target.value })} placeholder="Ex.: P-77, FPSO…"/></label><label>Empresa<input maxLength={100} value={cycleForm.company} onChange={e => setCycleForm({ ...cycleForm, company: e.target.value })} placeholder="Petrobras, SBM…"/></label><label>Contrato / OS<input maxLength={100} value={cycleForm.contract} onChange={e => setCycleForm({ ...cycleForm, contract: e.target.value })} placeholder="Opcional"/></label><label>Regime<input maxLength={40} value={cycleForm.rotation} onChange={e => setCycleForm({ ...cycleForm, rotation: e.target.value })} placeholder="Ex.: 14x21"/></label><label>Status<select value={cycleForm.status} onChange={e => setCycleForm({ ...cycleForm, status: e.target.value as CycleDraft['status'] })}><option value="planejado">Planejado</option><option value="embarcado">Embarcado</option><option value="concluido">Concluído</option></select></label><label className="offshore-full">Observações<textarea rows={2} maxLength={500} value={cycleForm.notes} onChange={e => setCycleForm({ ...cycleForm, notes: e.target.value })}/></label></div>
          {formError && <p className="offshore-form-error" role="alert">{formError}</p>}<div className="offshore-form-actions"><button className="primary" type="submit">{editingCycle ? 'Salvar alterações' : 'Salvar embarque'}</button><button className="capture" type="button" onClick={() => { setCycleForm(null); setEditingCycle(undefined); }}>Cancelar</button></div>
        </form>}
        {sortedCycles.length ? <div className="offshore-cycle-list">{sortedCycles.slice(0,cycleLimit).map(item => <article className={`offshore-record offshore-cycle ${item.status}`} key={item.id}><span className="offshore-record-mark" aria-hidden="true"/><div className="offshore-record-main"><b>{item.platform}</b><span>{dateLabel(item.embarkDate)} → {dateLabel(item.disembarkDate)} · {item.rotation} · {item.company}</span>{(item.contract || item.notes) && <small>{[item.contract && `Contrato ${item.contract}`, item.notes].filter(Boolean).join(' · ')}</small>}</div><div className="offshore-record-side"><b>{item.status === 'planejado' ? 'Planejado' : item.status === 'embarcado' ? `${cycleDays(item)}d em curso` : `${cycleDays(item)}d`}</b><div className="offshore-icon-actions"><button type="button" aria-label={`Editar embarque ${item.platform}`} title="Editar" onClick={() => editCycle(item)}><PencilLine size={16}/></button><button type="button" aria-label={`Excluir embarque ${item.platform}`} title="Excluir" onClick={() => deleteCycle(item)}><Trash2 size={16}/></button></div></div></article>)}{sortedCycles.length>cycleLimit&&<button type="button" className="capture" onClick={()=>setCycleLimit(limit=>limit+20)}>Carregar mais ciclos</button>}</div> : <div className="offshore-empty"><Anchor size={22}/><p>Seus embarques aparecerão aqui.</p><button type="button" className="primary" onClick={() => setCycleForm(blankCycle())}>Registrar primeiro embarque</button></div>}
      </section>

      <section className="panel offshore-panel" aria-labelledby="offshore-courses-title">
        <div className="offshore-section-heading"><div><h3 id="offshore-courses-title">Cursos e certificações</h3><p>Acompanhe a validade e saiba o que precisa renovar.</p></div><button type="button" className="offshore-add" aria-label="Adicionar curso" onClick={() => { setEditingCourse(undefined); setCourseForm(blankCourse()); setFormError(''); }}><Plus size={19}/></button></div>
        {courseForm && <form className="offshore-form" onSubmit={saveCourse}><div className="offshore-form-heading"><h4>{editingCourse ? 'Editar curso' : 'Novo curso'}</h4><button type="button" className="offshore-close" aria-label="Cancelar edição" onClick={() => { setCourseForm(null); setEditingCourse(undefined); setFormError(''); }}><X size={18}/></button></div>
          <div className="offshore-form-grid"><label className="offshore-full">Nome do curso<input required maxLength={140} value={courseForm.name} onChange={e => setCourseForm({ ...courseForm, name: e.target.value })} placeholder="Ex.: HUET, NR-35…"/></label><label>Número / código<input maxLength={80} value={courseForm.code} onChange={e => setCourseForm({ ...courseForm, code: e.target.value })} placeholder="Opcional"/></label><label>Entidade emissora<input maxLength={120} value={courseForm.issuer} onChange={e => setCourseForm({ ...courseForm, issuer: e.target.value })} placeholder="Ex.: OPITO"/></label><label>Emissão<input type="date" value={courseForm.issueDate} onChange={e => setCourseForm({ ...courseForm, issueDate: e.target.value })}/></label><label>Vencimento<input type="date" required value={courseForm.expiryDate} onChange={e => setCourseForm({ ...courseForm, expiryDate: e.target.value })}/></label><label>Sinalizar visualmente quando faltar<select value={courseForm.alertDays} onChange={e => setCourseForm({ ...courseForm, alertDays: Number(e.target.value) })}><option value="30">30 dias de antecedência</option><option value="60">60 dias de antecedência</option><option value="90">90 dias de antecedência</option><option value="180">180 dias de antecedência</option></select></label><label className="offshore-full">Observações<textarea rows={2} maxLength={500} value={courseForm.notes} onChange={e => setCourseForm({ ...courseForm, notes: e.target.value })}/></label></div>
          {formError && <p className="offshore-form-error" role="alert">{formError}</p>}<div className="offshore-form-actions"><button className="primary" type="submit">{editingCourse ? 'Salvar alterações' : 'Salvar curso'}</button><button className="capture" type="button" onClick={() => { setCourseForm(null); setEditingCourse(undefined); }}>Cancelar</button></div>
        </form>}
        {sortedCourses.length ? <div className="offshore-course-list">{sortedCourses.slice(0,courseLimit).map(item => { const validity = courseValidity(item); return <article className="offshore-record" key={item.id}><span className={`offshore-record-mark ${validity.status}`} aria-hidden="true"/><div className="offshore-record-main"><b>{item.name}</b><span>{[item.issuer, item.code].filter(Boolean).join(' · ') || 'Curso cadastrado'} · vence em {dateLabel(item.expiryDate)}</span>{(item.issueDate || item.notes) && <small>{[item.issueDate && `Emitido em ${dateLabel(item.issueDate)}`, item.notes].filter(Boolean).join(' · ')}</small>}</div><div className="offshore-record-side"><b className={`offshore-validity ${validity.status}`}>{validity.label}</b><div className="offshore-icon-actions"><button type="button" aria-label={`Editar curso ${item.name}`} title="Editar" onClick={() => editCourse(item)}><PencilLine size={16}/></button><button type="button" aria-label={`Excluir curso ${item.name}`} title="Excluir" onClick={() => deleteCourse(item)}><Trash2 size={16}/></button></div></div></article>; })}{sortedCourses.length>courseLimit&&<button type="button" className="capture" onClick={()=>setCourseLimit(limit=>limit+20)}>Carregar mais cursos</button>}</div> : <p className="offshore-empty-copy">Cadastre seus cursos obrigatórios para acompanhar os vencimentos.</p>}
      </section>

      <section className="panel offshore-panel" aria-labelledby="offshore-overtime-title">
        <div className="offshore-section-heading"><div><h3 id="offshore-overtime-title">Horas extras / sobreaviso</h3><p>Associe os apontamentos ao ciclo de embarque.</p></div><button type="button" className="offshore-add" aria-label="Adicionar horas extras" onClick={() => { setOvertimeForm(blankOvertime()); setFormError(''); }}><Plus size={19}/></button></div>
        {overtimeForm && <form className="offshore-form" onSubmit={saveOvertime}><div className="offshore-form-heading"><h4>Registrar horas</h4><button type="button" className="offshore-close" aria-label="Cancelar edição" onClick={() => setOvertimeForm(null)}><X size={18}/></button></div><div className="offshore-form-grid"><label>Embarque<select value={overtimeForm.cycleId} onChange={e => setOvertimeForm({ ...overtimeForm, cycleId: e.target.value })}><option value="">Sem vínculo</option>{state.cycles.map(cycle => <option value={cycle.id} key={cycle.id}>{cycle.platform} · {dateLabel(cycle.embarkDate)}</option>)}</select></label><label>Data<input type="date" required value={overtimeForm.date} onChange={e => setOvertimeForm({ ...overtimeForm, date: e.target.value })}/></label><label>Tipo<select value={overtimeForm.kind} onChange={e => setOvertimeForm({ ...overtimeForm, kind: e.target.value as OvertimeDraft['kind'] })}><option value="extra">Hora extra</option><option value="sobreaviso">Sobreaviso</option></select></label><label>Horas<input type="number" min="0.25" max="24" step="0.25" required value={overtimeForm.hours} onChange={e => setOvertimeForm({ ...overtimeForm, hours: Number(e.target.value) })}/></label><label className="offshore-full">Observação<input maxLength={180} value={overtimeForm.notes} onChange={e => setOvertimeForm({ ...overtimeForm, notes: e.target.value })} placeholder="Opcional"/></label></div>{formError && <p className="offshore-form-error" role="alert">{formError}</p>}<div className="offshore-form-actions"><button className="primary" type="submit">Salvar horas</button><button className="capture" type="button" onClick={() => setOvertimeForm(null)}>Cancelar</button></div></form>}
        {sortedOvertime.length ? <div className="offshore-overtime-list">{sortedOvertime.slice(0,overtimeLimit).map(item => { const cycle = state.cycles.find(row => row.id === item.cycleId); return <article key={item.id}><span className="offshore-overtime-icon"><Clock3 size={17}/></span><div><b>{item.kind === 'extra' ? 'Hora extra' : 'Sobreaviso'} · {item.hours.toLocaleString('pt-BR')}h</b><span>{dateLabel(item.date)}{cycle ? ` · ${cycle.platform}` : ''}{item.notes ? ` · ${item.notes}` : ''}</span></div><button type="button" aria-label="Excluir registro de horas" onClick={() => { if (window.confirm(`Excluir registro de ${item.kind === 'extra' ? 'hora extra' : 'sobreaviso'} de ${dateLabel(item.date)}?`)) update({ ...state, overtime: state.overtime.filter(row => row.id !== item.id) }); }}><Trash2 size={16}/></button></article>; })}{sortedOvertime.length>overtimeLimit&&<button type="button" className="capture" onClick={()=>setOvertimeLimit(limit=>limit+20)}>Carregar mais registros</button>}</div> : <p className="offshore-empty-copy">Nenhum registro de hora extra ainda.</p>}
      </section>

      <section className="panel offshore-panel offshore-history" aria-labelledby="offshore-history-title"><div className="offshore-section-heading"><div><h3 id="offshore-history-title">Histórico por plataforma</h3><p>Total de ciclos e dias registrados em cada local.</p></div></div>{platformHistory.length ? <div className="offshore-history-list"><div className="offshore-history-head"><span>Plataforma</span><span>Empresa</span><span>Embarques</span><span>Dias</span><span>Último</span></div>{platformHistory.map(([platform, data]) => <div className="offshore-history-row" key={platform}><b>{platform}</b><span>{data.company || '—'}</span><span>{data.count}</span><span>{data.days}d</span><span>{dateLabel(data.last)}</span></div>)}</div> : <p className="offshore-empty-copy">O histórico aparece quando você registrar seu primeiro embarque.</p>}</section>
      {status === 'saving' && <p className="offshore-save-state" role="status">Salvando alterações…</p>}{status === 'saved' && userId && <p className="offshore-save-state">Seus registros ficam salvos na sua conta.</p>}
    </>}
  </div>;
}
