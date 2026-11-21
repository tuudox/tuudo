import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Images, Plus, Trash2, X } from 'lucide-react';
import { bodyPhotoAngles, measureFields, prepareProgressPhoto, validateBodyMeasures, type BodyMeasure, type BodyPhotoAngle, type BodyPhotos } from './body-progress';
import { useAuth } from '../auth/auth-state';
import { workoutDate } from './workout-analysis';
import { useWorkoutClock } from './use-workout-clock';
import type { TrainingPlan } from './workout-plan';

type PhotoItem = { id: string; date: string; angle: BodyPhotoAngle; label: string; src: string };
const legacyPhotos = (item: BodyMeasure): BodyPhotos => ({ ...item.photos, ...(!item.photos?.front && item.photo ? { front: item.photo } : {}) });
const formatDate = (date: string) => date.split('-').reverse().join('/');
const emptyMeasures: BodyMeasure[] = [];

export function BodyPhotosPage({ plan, onSave, openDate, onClearOpenDate }: { plan: TrainingPlan; onSave: (plan: TrainingPlan) => Promise<void>; openDate: string | null; onClearOpenDate: () => void }) {
  const now = useWorkoutClock();
  const { session } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [date, setDate] = useState(workoutDate(now));
  const [files, setFiles] = useState<Partial<Record<BodyPhotoAngle, File>>>({});
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [olderDate, setOlderDate] = useState('');
  const [newerDate, setNewerDate] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<{ before: BodyPhotos; after: BodyPhotos; text?: string; error?: string } | null>(null);
  const measures = plan.measures ?? emptyMeasures;
  const snapshots = useMemo(() => {
    const byDate = new Map<string, { id: string; date: string; photos: BodyPhotos }>();
    for (const item of measures) {
      const photos = legacyPhotos(item);
      if (!Object.values(photos).some(Boolean)) continue;
      const current = byDate.get(item.date);
      byDate.set(item.date, { id: current?.id || item.id, date: item.date, photos: { ...current?.photos, ...photos } });
    }
    return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [measures]);
  const photoItems = useMemo<PhotoItem[]>(() => snapshots.flatMap(snapshot => bodyPhotoAngles.flatMap(([angle, label]) => {
    const src = snapshot.photos[angle];
    return src ? [{ id: `${snapshot.id}-${angle}`, date: snapshot.date, angle, label, src }] : [];
  })), [snapshots]);
  const sourceEntries = editingDate ? measures.filter(item => item.date === editingDate) : measures.filter(item => item.date === date);
  const sourcePhotos = sourceEntries.reduce<BodyPhotos>((result, item) => ({ ...result, ...legacyPhotos(item) }), {});
  const previews = useMemo(() => Object.fromEntries(Object.entries(files).map(([angle, file]) => [angle, URL.createObjectURL(file)])) as Partial<Record<BodyPhotoAngle, string>>, [files]);

  useEffect(() => {
    if (!formOpen) return;
    const frame = window.requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    return () => window.cancelAnimationFrame(frame);
  }, [formOpen]);
  const routedViewerIndex = openDate ? photoItems.findIndex(item => item.date === openDate) : -1;
  const activeViewerIndex = viewerIndex ?? (routedViewerIndex >= 0 ? routedViewerIndex : null);
  useEffect(() => { if (activeViewerIndex !== null) viewerRef.current?.focus(); }, [activeViewerIndex]);
  useEffect(() => () => { Object.values(previews).forEach(url => URL.revokeObjectURL(url)); }, [previews]);

  function startNew() { setDate(workoutDate(now)); setEditingDate(null); setFiles({}); setError(''); setFormOpen(true); }
  function editDate(value: string) { setDate(value); setEditingDate(value); setFiles({}); setError(''); setFormOpen(true); }
  function changeFile(angle: BodyPhotoAngle, file?: File) { setFiles(current => ({ ...current, [angle]: file })); }
  function closeViewer() { setViewerIndex(null); onClearOpenDate(); }
  function moveViewer(delta: number) { if (activeViewerIndex !== null) setViewerIndex((activeViewerIndex + delta + photoItems.length) % photoItems.length); }

  async function savePhotos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const movingDate = Boolean(editingDate && editingDate !== date);
      const targetEntries = measures.filter(item => item.date === date && (!movingDate || item.date !== editingDate));
      const source = editingDate ? measures.filter(item => item.date === editingDate) : targetEntries;
      const targetPhotoEntry = targetEntries.find(item => item.photo || Object.values(item.photos || {}).some(Boolean));
      const sourcePhotoEntry = source.find(item => item.photo || Object.values(item.photos || {}).some(Boolean));
      if (editingDate && editingDate !== date && targetPhotoEntry) throw new Error('Já existe um registro de fotos nessa data. Escolha outra data ou abra o registro existente.');
      const photos = { ...(editingDate ? sourcePhotos : targetEntries.reduce<BodyPhotos>((result, item) => ({ ...result, ...legacyPhotos(item) }), {})) };
      const current = movingDate ? targetPhotoEntry || targetEntries.find(item => !item.photo && !Object.values(item.photos || {}).length) : editingDate ? sourcePhotoEntry : targetPhotoEntry || targetEntries.find(item => !item.photo && !Object.values(item.photos || {}).length);
      const selected = Object.keys(files).filter(angle => files[angle as BodyPhotoAngle]).length;
      if (!Object.values(photos).some(Boolean) && selected < 3) throw new Error('Escolha ao menos três fotos para criar o registro: frente, costas e uma lateral.');
      for (const [angle] of bodyPhotoAngles) {
        const file = files[angle];
        if (file) photos[angle] = await prepareProgressPhoto(file);
      }
      const photoCount = bodyPhotoAngles.filter(([angle]) => Boolean(photos[angle])).length;
      if (photoCount < 3 || photoCount > 4) throw new Error('Cada data precisa ter três ou quatro fotos.');
      const item: BodyMeasure = { ...(current || {} as BodyMeasure), id: current?.id || crypto.randomUUID(), date, photos, photo: undefined };
      let nextMeasures = measures;
      if (editingDate && editingDate !== date) {
        const sourcePhotoIds = new Set(source.filter(entry => entry.photo || Object.values(entry.photos || {}).some(Boolean)).map(entry => entry.id));
        nextMeasures = nextMeasures.flatMap(entry => {
          if (!sourcePhotoIds.has(entry.id)) return [entry];
          const withoutPhotos = { ...entry, photo: undefined, photos: undefined };
          return measureFields.some(([key]) => withoutPhotos[key] !== undefined) ? [withoutPhotos] : [];
        });
      }
      nextMeasures = current ? nextMeasures.map(existing => existing.id === current.id ? item : existing) : [...nextMeasures, item];
      validateBodyMeasures(nextMeasures);
      await onSave({ ...plan, measures: nextMeasures });
      setFiles({});
      setEditingDate(null);
      setFormOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar as fotos.');
    } finally { setSaving(false); }
  }

  async function deletePhotos(snapshotDate: string) {
    if (!window.confirm(`Excluir as fotos registradas em ${formatDate(snapshotDate)}? As medidas dessa data serão mantidas.`)) return;
    setSaving(true); setError('');
    try {
      const nextMeasures = measures.flatMap(item => {
        if (item.date !== snapshotDate) return [item];
        const withoutPhotos = { ...item, photo: undefined, photos: undefined };
        return measureFields.some(([key]) => withoutPhotos[key] !== undefined) ? [withoutPhotos] : [];
      });
      validateBodyMeasures(nextMeasures);
      await onSave({ ...plan, measures: nextMeasures });
      if (viewerPhoto?.date === snapshotDate) setViewerIndex(null);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível excluir as fotos.'); }
    finally { setSaving(false); }
  }

  const older = snapshots.find(item => item.date === olderDate) ?? snapshots.at(-1);
  const newer = snapshots.find(item => item.date === newerDate) ?? snapshots[0];
  const compareOlder = older?.date ?? '';
  const compareNewer = newer?.date ?? '';
  const validDates = Boolean(older && newer && compareOlder < compareNewer);
  const pairs = bodyPhotoAngles.flatMap(([angle, label]) => {
    const before = older?.photos[angle];
    const after = newer?.photos[angle];
    return before && after ? [{ angle: label, before, after }] : [];
  });
  const currentAnalysis = analysis && analysis.before === older?.photos && analysis.after === newer?.photos ? analysis : null;

  async function analyzePhotos() {
    if (!session?.access_token || !older || !newer || !validDates || !pairs.length || analyzing) return;
    setAnalyzing(true);
    setAnalysis(null);
    const selection = { before: older.photos, after: newer.photos };
    try {
      const response = await fetch('/api/workout-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ action: 'compare-photos', pairs }),
        signal: AbortSignal.timeout(35000),
      });
      const result = await response.json() as { analysis?: string; error?: string };
      if (!response.ok || !result.analysis) throw new Error(result.error || 'Não foi possível comparar as fotos agora.');
      setAnalysis({ ...selection, text: result.analysis });
    } catch (reason) {
      setAnalysis({ ...selection, error: reason instanceof Error && reason.name === 'Error' ? reason.message : 'Não foi possível comparar as fotos agora. Tente novamente.' });
    } finally {
      setAnalyzing(false);
    }
  }

  async function printReport() {
    const report = document.getElementById('body-photo-report');
    if (!report) return;
    await Promise.all(Array.from(report.querySelectorAll('img'), image => image.decode().catch(() => undefined)));
    if (!report.isConnected) return;
    const root = document.documentElement;
    root.classList.add('printing-body-photo-report');
    window.addEventListener('afterprint', () => root.classList.remove('printing-body-photo-report'), { once: true });
    window.print();
  }

  const viewerPhoto = activeViewerIndex === null ? undefined : photoItems[activeViewerIndex];

  return <section className="body-photos-page" aria-labelledby="body-photos-title">
    <div className="body-photos-heading"><div><span className="eyebrow">ACOMPANHAMENTO CORPORAL</span><h2 id="body-photos-title">Fotos de evolução</h2><p>Organize suas fotos por data e compare os mesmos ângulos ao longo do tempo.</p></div></div>
    <div className="body-photos-toolbar"><div><Images size={19}/><span>{snapshots.length} {snapshots.length === 1 ? 'data registrada' : 'datas registradas'}</span></div><button type="button" className="primary" onClick={startNew}><Plus size={17}/> Adicionar fotos</button></div>
    {formOpen && <form ref={formRef} className="body-photos-form" onSubmit={savePhotos}>
      <div className="body-photos-form-title"><div><h3>{editingDate ? 'Editar registro de fotos' : 'Novo registro de fotos'}</h3><p>Use o mesmo enquadramento e iluminação para comparar melhor.</p></div><button type="button" className="body-icon-button" aria-label="Fechar formulário" onClick={() => {setFormOpen(false);setEditingDate(null);}}><X size={18}/></button></div>
      <label className="body-photos-date">Data do registro<input type="date" value={date} max={workoutDate(now)} onChange={event => setDate(event.target.value)} required/></label>
      {editingDate && <div className="body-photos-existing">Você pode alterar somente a data e salvar. As fotos atuais serão mantidas; escolha um arquivo apenas para trocar uma posição.</div>}
      <div className="body-photos-input-grid">{bodyPhotoAngles.map(([angle, label]) => {const preview=previews[angle]||sourcePhotos[angle];const selected=files[angle];return <label className={`body-photo-upload ${selected?'has-selection':''}`} key={angle}><span>{label}{angle !== 'right' && <b> · necessária</b>}</span>{preview&&<img src={preview} alt={selected?`Nova foto selecionada: ${label}`:`Foto atual: ${label}`}/>}<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" aria-label={`Foto ${label}`} onChange={event => changeFile(angle, event.currentTarget.files?.[0])}/>{selected&&<span className="body-photo-selected" role="status">✓ Foto escolhida: {selected.name}</span>}</label>})}</div>
      {!editingDate && <p className="body-photos-hint">Para uma nova data, envie três fotos: frente, costas e uma lateral. A segunda lateral é opcional.</p>}
      {error && <p role="alert" className="workout-error">{error}</p>}
      <div className="body-photos-form-actions"><button type="submit" className="primary" disabled={saving}>{saving ? 'Salvando fotos…' : 'Salvar fotos'}</button><button type="button" className="capture" onClick={() => {setFormOpen(false);setEditingDate(null);}}>Cancelar</button></div>
    </form>}
    {snapshots.length === 0 ? <div className="body-photos-empty"><Images size={24}/><h3>Sua galeria começa aqui</h3><p>Adicione fotos de frente, costas e laterais para acompanhar as mudanças do seu corpo.</p><button type="button" className="primary" onClick={startNew}><Plus size={17}/> Criar primeiro registro</button></div> : <>
      {snapshots.length > 1 && <section className="body-photo-compare" aria-labelledby="body-photo-compare-title">
        <div><h3 id="body-photo-compare-title">Comparar evolução</h3><p>Veja os mesmos ângulos em duas datas.</p></div>
        <div className="body-photo-compare-selects"><label>Data inicial<select value={compareOlder} onChange={event => setOlderDate(event.target.value)}>{snapshots.slice().reverse().map(item => <option key={item.id} value={item.date}>{formatDate(item.date)}</option>)}</select></label><label>Data mais recente<select value={compareNewer} onChange={event => setNewerDate(event.target.value)}>{snapshots.map(item => <option key={item.id} value={item.date}>{formatDate(item.date)}</option>)}</select></label></div>
        {!validDates ? <p className="body-photos-hint">A data inicial deve vir antes da data mais recente.</p> : <>
          <div className="body-photo-ai">
            <button type="button" className="primary" disabled={analyzing || !pairs.length || !session?.access_token} aria-describedby="body-photo-ai-hint" onClick={() => void analyzePhotos()}>{analyzing ? 'Comparando fotos…' : 'Comparar com IA'}</button>
            <p id="body-photo-ai-hint" className="body-photos-hint">{!pairs.length ? 'Selecione duas datas com pelo menos um ângulo em comum.' : !session?.access_token ? 'Entre na sua conta para comparar com IA.' : 'Ao comparar, as fotos dos ângulos em comum destas duas datas são enviadas ao Google Gemini.'}</p>
            {currentAnalysis?.error && <p role="alert" className="workout-error">{currentAnalysis.error}</p>}
            {currentAnalysis?.text && <>
              <div className="body-photo-ai-result" role="status"><h4>Análise da IA</h4><p>{currentAnalysis.text}</p></div>
              <button type="button" className="capture" onClick={() => void printReport()}>Salvar relatório em PDF</button>
              {createPortal(<article id="body-photo-report" className="body-photo-report">
                <header><h1>Relatório de evolução</h1><p>{formatDate(compareOlder)} a {formatDate(compareNewer)}</p></header>
                <h2>Análise da IA</h2>
                <p className="body-photo-report-analysis">{currentAnalysis.text}</p>
                {pairs.map(pair => <section key={pair.angle}>
                  <h2>{pair.angle}</h2>
                  <div className="body-photo-report-pair">
                    <figure><img src={pair.before} alt={pair.angle + ' no registro inicial'}/><figcaption>{formatDate(compareOlder)}</figcaption></figure>
                    <figure><img src={pair.after} alt={pair.angle + ' no registro mais recente'}/><figcaption>{formatDate(compareNewer)}</figcaption></figure>
                  </div>
                </section>)}
              </article>, document.body)}
            </>}
          </div>
          <div className="body-photo-compare-grid">{bodyPhotoAngles.map(([angle, label]) => <article key={angle}><h4>{label}</h4><div>{[older, newer].map((snapshot, index) => <figure key={index}>{snapshot?.photos[angle] ? <img src={snapshot.photos[angle]} alt={`${label} em ${formatDate(snapshot.date)}`} loading="lazy"/> : <span className="body-photo-missing">Sem foto</span>}<figcaption>{formatDate(index === 0 ? compareOlder : compareNewer)}</figcaption></figure>)}</div></article>)}</div>
        </>}
      </section>}
      <div className="body-photo-gallery" aria-label="Galeria de fotos agrupadas por data">{snapshots.map(snapshot => <article className="body-photo-date-card" key={snapshot.id}><div className="body-photo-date-heading"><div><span>REGISTRO</span><h3>{formatDate(snapshot.date)}</h3></div><div className="body-photo-card-actions"><button type="button" className="body-text-button" onClick={() => editDate(snapshot.date)}>Editar registro</button><button type="button" className="body-photo-delete" disabled={saving} onClick={()=>void deletePhotos(snapshot.date)} aria-label={`Excluir fotos de ${formatDate(snapshot.date)}`} title="Excluir registro de fotos"><Trash2 size={17}/></button></div></div><div className="body-photo-grid">{bodyPhotoAngles.map(([angle, label]) => snapshot.photos[angle] ? <button type="button" className="body-photo-tile" key={angle} onClick={() => setViewerIndex(photoItems.findIndex(item => item.id === `${snapshot.id}-${angle}`))} aria-label={`Abrir foto ${label} de ${formatDate(snapshot.date)}`}><img src={snapshot.photos[angle]} alt={`${label} · ${formatDate(snapshot.date)}`} loading="lazy"/><span>{label}</span></button> : null)}</div></article>)}</div>
    </>}
    {viewerPhoto && <div className="body-photo-viewer" role="dialog" aria-modal="true" aria-label={`Foto ${viewerPhoto.label} de ${formatDate(viewerPhoto.date)}`} tabIndex={-1} ref={viewerRef} onKeyDown={event => { if (event.key === 'Escape') closeViewer(); if (event.key === 'ArrowLeft') moveViewer(-1); if (event.key === 'ArrowRight') moveViewer(1); }} onClick={closeViewer}><div className="body-photo-viewer-panel" onClick={event => event.stopPropagation()}><div className="body-photo-viewer-head"><div><span>{viewerPhoto.label}</span><strong>{formatDate(viewerPhoto.date)}</strong><small>{activeViewerIndex! + 1} de {photoItems.length}</small></div><button type="button" className="body-icon-button" aria-label="Fechar foto" onClick={closeViewer}><X size={21}/></button></div><div className="body-photo-viewer-image"><button type="button" className="body-photo-viewer-arrow" aria-label="Foto anterior" onClick={() => moveViewer(-1)}><ChevronLeft size={22}/></button><img src={viewerPhoto.src} alt={`${viewerPhoto.label} · ${formatDate(viewerPhoto.date)}`}/><button type="button" className="body-photo-viewer-arrow" aria-label="Próxima foto" onClick={() => moveViewer(1)}><ChevronRight size={22}/></button></div></div></div>}
  </section>;
}
