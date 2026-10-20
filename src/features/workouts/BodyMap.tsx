import type { KeyboardEvent } from 'react';
import bodyMapData from './body-map-data.json';
import type { WorkoutFocus } from './workout-plan';
import { workoutFocusAreas } from './workout-plan';

// Muscle paths are adapted from react-native-body-highlighter (MIT); see the
// adjacent third-party notice. Each path is the muscle surface itself.
const muscleGroups: Record<string, WorkoutFocus> = {
  chest: 'chest', abs: 'core', obliques: 'core', 'lower-back': 'core',
  'upper-back': 'back', trapezius: 'back',
  deltoids: 'shoulders', biceps: 'arms', triceps: 'arms', forearm: 'arms',
  adductors: 'legs', quadriceps: 'legs', hamstring: 'legs', calves: 'legs',
  gluteal: 'glutes',
};

type BodyPart = { slug: string; path: { left?: string[]; right?: string[] } };

export function BodyMap({ values, selected, onSelect, back = false }: {
  values: Partial<Record<WorkoutFocus, number>>;
  selected?: WorkoutFocus;
  onSelect?: (focus: WorkoutFocus) => void;
  back?: boolean;
}) {
  const parts = (back ? bodyMapData.back : bodyMapData.front) as BodyPart[];
  const max = Math.max(1, ...Object.values(values).map(value => value || 0));

  function handleKeyDown(event: KeyboardEvent<SVGPathElement>, focus: WorkoutFocus) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(focus);
    }
  }

  return <svg viewBox={back ? '724 0 724 1448' : '0 0 724 1448'} className="workout-body-map" role={onSelect ? 'group' : 'img'} aria-label={back ? 'Mapa muscular anatômico de costas' : 'Mapa muscular anatômico de frente'}>
    {parts.flatMap(part => {
      const focus = muscleGroups[part.slug];
      const amount = focus ? values[focus] || 0 : 0;
      const active = !!focus && (amount > 0 || focus === selected);
      const opacity = active ? (focus === selected ? .88 : .28 + .58 * amount / max) : .32;
      const paths = [...(part.path.left || []), ...(part.path.right || [])];
      return paths.map((d, index) => <path
        key={`${part.slug}-${index}`}
        d={d}
        className={active ? 'workout-body-muscle is-active' : 'workout-body-muscle'}
        fill={active ? 'var(--workout-muscle-active,#ff9417)' : 'var(--workout-muscle-base,#8b9aa6)'}
        fillOpacity={opacity}
        stroke={active ? 'var(--workout-muscle-active,#ff9417)' : 'var(--workout-muscle-edge,#263746)'}
        strokeWidth={active ? 1.4 : 2.2}
        strokeLinejoin="round"
        role={focus && onSelect ? 'button' : undefined}
        tabIndex={focus && onSelect ? 0 : undefined}
        aria-label={focus ? `${workoutFocusAreas.find(area => area.value === focus)?.label}: ${amount}` : undefined}
        aria-pressed={focus && selected ? focus === selected : undefined}
        onClick={() => focus && onSelect?.(focus)}
        onKeyDown={event => focus && handleKeyDown(event, focus)}
      ><title>{part.slug.replaceAll('-', ' ')}</title></path>);
    })}
  </svg>;
}
