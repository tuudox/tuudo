import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Images, Plus, Trash2, X } from 'lucide-react';
import { bodyPhotoAngles, measureFields, prepareProgressPhoto, validateBodyMeasures, type BodyMeasure, type BodyPhotoAngle, type BodyPhotos } from './body-progress';
import { workoutDate } from './workout-analysis';
import { useWorkoutClock } from './use-workout-clock';
import type { TrainingPlan } from './workout-plan';

type PhotoItem = { id: string; date: string; angle: BodyPhotoAngle; label: string; src: string };
const legacyPhotos = (item: BodyMeasure): BodyPhotos => ({ ...item.photos, ...(!item.photos?.front && item.photo ? { front: item.photo } : {}) });
const formatDate = (date: string) => date.split('-').reverse().join('/');

export function BodyPhotosPage({ plan, onSave, openDate, onClearOpenDate }: { plan: TrainingPlan; onSave: (plan: TrainingPlan) => Promise<void>; openDate: string | null; onClearOpenDate: () => void }) {
  const now = useWorkoutClock();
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
  const measures = plan.measures || [];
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
  useEffect(() => { if (viewerIndex !== null) viewerRef.current?.focus(); }, [viewerIndex]);
  useEffect(() => () => { Object.values(previews).forEach(url => URL.revokeObjectURL(url)); }, [previews]);
  useEffect(() => {
    if (!openDate) return;
    const index = photoItems.findIndex(item => item.date === openDate);
    if (index >= 0) setViewerIndex(index);
    onClearOpenDate();
  }, [openDate, photoItems, onClearOpenDate]);

  function startNew() { setDate(workoutDate(now)); setEditingDate(null); setFiles({}); setError(''); setFormOpen(true); }
  function editDate(value: string) { setDate(value); setEditingDate(value); setFiles({}); setError(''); setFormOpen(true); }
  function changeFile(angle: BodyPhotoAngle, file?: File) { setFiles(current => ({ ...current, [angle]: file })); }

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
      const photos = editingDate ? sourcePhotos : targetEntries.reduce<BodyPhotos>((result, item) => ({ ...result, ...legacyPhotos(item) }), {});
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

  const compareOlder = olderDate || snapshots.at(-1)?.date || '';
  const compareNewer = newerDate || snapshots[0]?.date || '';
  const older = snapshots.find(item => item.date === compareOlder);
  const newer = snapshots.find(item => item.date === compareNewer);
  const viewerPhoto = viewerIndex === null ? undefined : photoItems[viewerIndex];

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
      <div className="body-photo-gallery" aria-label="Galeria de fotos agrupadas por data">{snapshots.map(snapshot => <article className="body-photo-date-card" key={snapshot.id}><div className="body-photo-date-heading"><div><span>REGISTRO</span><h3>{formatDate(snapshot.date)}</h3></div><div className="body-photo-card-actions"><button type="button" className="body-text-button" onClick={() => editDate(snapshot.date)}>Editar registro</button><button type="button" className="body-photo-delete" disabled={saving} onClick={()=>void deletePhotos(snapshot.date)} aria-label={`Excluir fotos de ${formatDate(snapshot.date)}`} title="Excluir registro de fotos"><Trash2 size={17}/></button></div></div><div className="body-photo-grid">{bodyPhotoAngles.map(([angle, label]) => snapshot.photos[angle] ? <button type="button" className="body-photo-tile" key={angle} onClick={() => setViewerIndex(photoItems.findIndex(item => item.id === `${snapshot.id}-${angle}`))} aria-label={`Abrir foto ${label} de ${formatDate(snapshot.date)}`}><img src={snapshot.photos[angle]} alt={`${label} · ${formatDate(snapshot.date)}`} loading="lazy"/><span>{label}</span></button> : null)}</div></article>)}</div>
      {snapshots.length > 1 && <section className="body-photo-compare" aria-labelledby="body-photo-compare-title"><div><h3 id="body-photo-compare-title">Comparar evolução</h3><p>Veja os mesmos ângulos em duas datas.</p></div><div className="body-photo-compare-selects"><label>Data inicial<select value={compareOlder} onChange={event => setOlderDate(event.target.value)}>{snapshots.slice().reverse().map(item => <option key={item.id} value={item.date}>{formatDate(item.date)}</option>)}</select></label><label>Data mais recente<select value={compareNewer} onChange={event => setNewerDate(event.target.value)}>{snapshots.map(item => <option key={item.id} value={item.date}>{formatDate(item.date)}</option>)}</select></label></div>{compareOlder === compareNewer ? <p className="body-photos-hint">Escolha duas datas diferentes para comparar.</p> : <div className="body-photo-compare-grid">{bodyPhotoAngles.map(([angle, label]) => <article key={angle}><h4>{label}</h4><div>{[older, newer].map((snapshot, index) => <figure key={index}>{snapshot?.photos[angle] ? <img src={snapshot.photos[angle]} alt={`${label} em ${formatDate(snapshot.date)}`} loading="lazy"/> : <span className="body-photo-missing">Sem foto</span>}<figcaption>{formatDate(index === 0 ? compareOlder : compareNewer)}</figcaption></figure>)}</div></article>)}</div>}</section>}
    </>}
    {viewerPhoto && <div className="body-photo-viewer" role="dialog" aria-modal="true" aria-label={`Foto ${viewerPhoto.label} de ${formatDate(viewerPhoto.date)}`} tabIndex={-1} ref={viewerRef} onKeyDown={event => { if (event.key === 'Escape') setViewerIndex(null); if (event.key === 'ArrowLeft') setViewerIndex(index => index === null ? null : (index - 1 + photoItems.length) % photoItems.length); if (event.key === 'ArrowRight') setViewerIndex(index => index === null ? null : (index + 1) % photoItems.length); }} onClick={() => setViewerIndex(null)}><div className="body-photo-viewer-panel" onClick={event => event.stopPropagation()}><div className="body-photo-viewer-head"><div><span>{viewerPhoto.label}</span><strong>{formatDate(viewerPhoto.date)}</strong><small>{viewerIndex! + 1} de {photoItems.length}</small></div><button type="button" className="body-icon-button" aria-label="Fechar foto" onClick={() => setViewerIndex(null)}><X size={21}/></button></div><div className="body-photo-viewer-image"><button type="button" className="body-photo-viewer-arrow" aria-label="Foto anterior" onClick={() => setViewerIndex(index => index === null ? null : (index - 1 + photoItems.length) % photoItems.length)}><ChevronLeft size={22}/></button><img src={viewerPhoto.src} alt={`${viewerPhoto.label} · ${formatDate(viewerPhoto.date)}`}/><button type="button" className="body-photo-viewer-arrow" aria-label="Próxima foto" onClick={() => setViewerIndex(index => index === null ? null : (index + 1) % photoItems.length)}><ChevronRight size={22}/></button></div></div></div>}
  </section>;
}
