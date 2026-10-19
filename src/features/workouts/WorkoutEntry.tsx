import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { WorkoutMockup } from './WorkoutMockup';

const ExistingWorkoutArea=lazy(()=>import('./WorkoutScreen').then(module=>({default:module.WorkoutScreen})));

export function WorkoutEntry(){
  const [params]=useSearchParams();
  if(params.get('view')==='legacy')return <Suspense fallback={<p className="task-feedback" role="status">Abrindo planejamento de treinos…</p>}><ExistingWorkoutArea/></Suspense>;
  return <WorkoutMockup/>;
}
