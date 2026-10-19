import type { WorkoutFocus } from './workout-plan';
import { workoutFocusAreas } from './workout-plan';

const shapes:Record<WorkoutFocus,string>={
  chest:'M66 78 L98 73 L98 104 L69 109 Z M102 73 L134 78 L131 109 L102 104 Z',
  back:'M66 78 L100 70 L134 78 L126 132 L100 145 L74 132 Z',
  shoulders:'M65 76 Q46 78 43 104 L62 110 L72 83 Z M135 76 Q154 78 157 104 L138 110 L128 83 Z',
  arms:'M43 106 L61 112 L48 166 L30 163 Z M139 112 L157 106 L170 163 L152 166 Z',
  core:'M71 112 L99 108 L129 112 L122 161 L78 161 Z',
  glutes:'M77 145 L100 150 L123 145 L130 183 L101 190 L70 183 Z',
  legs:'M76 174 L98 179 L94 232 L85 298 L67 298 L69 229 Z M102 179 L124 174 L131 229 L133 298 L115 298 L106 232 Z',
};
export function BodyMap({values,selected,onSelect,back=false}:{values:Partial<Record<WorkoutFocus,number>>;selected?:WorkoutFocus;onSelect?:(focus:WorkoutFocus)=>void;back?:boolean}){
  const max=Math.max(1,...Object.values(values).map(value=>value||0));
  return <svg viewBox="0 0 200 320" className="workout-body-map" role="img" aria-label={back?'Mapa corporal de costas':'Mapa corporal de frente'}><circle cx={100} cy={36} r={25} fill="var(--surface-soft)" stroke="var(--line)"/><path d="M86 60 L86 72 L65 77 L43 102 L28 163 L37 174 L50 165 L65 124 L72 163 L67 229 L65 300 L86 308 L98 236 L100 198 L102 236 L114 308 L135 300 L133 229 L128 163 L135 124 L150 165 L163 174 L172 163 L157 102 L135 77 L114 72 L114 60" fill="var(--surface-soft)" stroke="var(--line)"/>{workoutFocusAreas.filter(area=>back?!['chest','core'].includes(area.value):!['back','glutes'].includes(area.value)).map(area=><path key={area.value} d={shapes[area.value]} fill="var(--mineral)" fillOpacity={(values[area.value]||0)>0?.2+.8*(values[area.value]||0)/max:.06} stroke={selected===area.value?'var(--gold,#d8ae32)':'var(--line)'} strokeWidth={selected===area.value?4:1} role={onSelect?'button':undefined} tabIndex={onSelect?0:undefined} aria-label={`${area.label}: ${values[area.value]||0}`} onClick={()=>onSelect?.(area.value)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect?.(area.value);}}}><title>{area.label}: {values[area.value]||0}</title></path>)}</svg>;
}
