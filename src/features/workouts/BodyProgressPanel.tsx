import { useWorkoutClock } from './use-workout-clock';
import { useState, type FormEvent } from 'react';
import type { TrainingPlan } from './workout-plan';
import { measureFields,prepareProgressPhoto,validateBodyMeasures,type BodyMeasure } from './body-progress';
import { workoutDate } from './workout-analysis';

export function BodyProgressPanel({plan,onSave}:{plan:TrainingPlan;onSave:(plan:TrainingPlan)=>Promise<void>}){
  const now=useWorkoutClock();
  const [open,setOpen]=useState(false),[saving,setSaving]=useState(false);
  const [editing,setEditing]=useState<BodyMeasure|null>(null),[error,setError]=useState('');
  const [field,setField]=useState<typeof measureFields[number][0]>('weightKg');
  const entries=(plan.measures||[]).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const [left,setLeft]=useState(''),[right,setRight]=useState('');
  const points=entries.filter(item=>item[field]!==undefined);
  const photos=entries.filter(item=>item.photo);
  async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const data=new FormData(event.currentTarget);setSaving(true);setError('');try{
    const item:BodyMeasure={id:editing?.id||crypto.randomUUID(),date:String(data.get('date')),photo:editing?.photo};for(const [key] of measureFields)if(data.get(key))item[key]=Number(data.get(key));
    const file=data.get('photo') as File;if(file?.size)item.photo=await prepareProgressPhoto(file);if(data.get('removePhoto'))item.photo=undefined;
    const measures=editing?entries.map(entry=>entry.id===editing.id?item:entry):[...entries,item];validateBodyMeasures(measures);await onSave({...plan,measures});setOpen(false);setEditing(null);
  }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar as medidas.');}finally{setSaving(false);}}
  const minimum=Math.min(...points.map(item=>item[field]!)),maximum=Math.max(...points.map(item=>item[field]!));
  return <section className="panel workout-targets" aria-labelledby="body-progress-title"><h3 id="body-progress-title">Medidas e fotos</h3><p>Fotos e medidas ficam no planejamento privado da sua conta e no backup. Em demonstração, ficam neste dispositivo. Fotos são reduzidas para armazenamento, com limite de 20 imagens.</p>
    {!open?<button className="capture" onClick={()=>{setEditing(null);setOpen(true);setError('');}}>Registrar medidas ou foto</button>:<form key={editing?.id||'new'} onSubmit={submit}><fieldset disabled={saving}><legend>{editing?'Editar medição':'Nova medição'}</legend><label>Data da medição<input name="date" type="date" required max={workoutDate(now)} defaultValue={editing?.date||workoutDate(now)}/></label>{measureFields.map(([key,label])=><label key={key}>{label}<input type="number" name={key} min={0.1} max={700} step="0.1" defaultValue={editing?.[key]}/></label>)}<label>Foto (opcional)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"/></label>{editing?.photo&&<label><input name="removePhoto" type="checkbox"/>Remover foto deste registro</label>}<div><button className="primary" type="submit">{saving?'Salvando…':'Salvar medição'}</button><button type="button" className="capture" onClick={()=>setOpen(false)}>Cancelar</button></div></fieldset></form>}
    {error&&<p role="alert" className="workout-error">{error}</p>}
    <label>Medida no gráfico<select value={field} onChange={event=>setField(event.target.value as typeof field)}>{measureFields.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    {points.length>1?<><svg className="body-measure-chart" viewBox="0 0 600 180" role="img" aria-label={`Evolução de ${measureFields.find(([key])=>key===field)?.[1]}`}><polyline fill="none" stroke="currentColor" strokeWidth={3} points={points.map((item,index)=>`${20+560*index/(points.length-1)},${150-120*(item[field]!-minimum)/(maximum-minimum||1)}`).join(' ')}/>{points.map((item,index)=><circle key={item.id} cx={20+560*index/(points.length-1)} cy={150-120*(item[field]!-minimum)/(maximum-minimum||1)} r={4}><title>{item.date}: {item[field]}</title></circle>)}</svg><p>{points[0].date}: {points[0][field]} → {points[points.length-1].date}: {points[points.length-1][field]}</p></>:<p>Registre duas medições desta medida para visualizar a evolução.</p>}
    {photos.length>1&&<><div className="body-photo-select"><label>Foto anterior<select value={left||photos[0].id} onChange={event=>setLeft(event.target.value)}>{photos.map(item=><option key={item.id} value={item.id}>{item.date}</option>)}</select></label><label>Foto posterior<select value={right||photos[photos.length-1].id} onChange={event=>setRight(event.target.value)}>{photos.map(item=><option key={item.id} value={item.id}>{item.date}</option>)}</select></label></div><div className="body-photo-comparison">{[left||photos[0].id,right||photos[photos.length-1].id].map((id,index)=>{const item=photos.find(photo=>photo.id===id);return item?<figure key={index}><img src={item.photo} alt={`Evolução corporal em ${item.date}`} loading="lazy"/><figcaption>{item.date}</figcaption></figure>:null;})}</div></>}
    <details><summary>Histórico de medidas ({entries.length})</summary>{entries.slice().reverse().map(item=><article key={item.id}><h4>{item.date.split('-').reverse().join('/')}</h4><p>{measureFields.filter(([key])=>item[key]!==undefined).map(([key,label])=>`${label}: ${item[key]}`).join(' · ')}</p>{item.photo&&<img className="body-photo-thumb" src={item.photo} alt={`Registro em ${item.date}`} loading="lazy"/>}<button className="capture" disabled={saving||open} onClick={()=>{setEditing(item);setOpen(true);}}>Editar medição</button></article>)}</details>
  </section>;
}
