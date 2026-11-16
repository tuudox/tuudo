export function isTimedExercise(target:string):boolean{
  return /\b\d+(?:[.,]\d+)?\s*(?:s|seg(?:undo)?s?|min(?:uto)?s?)\b/i.test(target);
}

export function exerciseQuantityLabel(target:string):string{
  return isTimedExercise(target)?target:`${target} repetições`;
}

export function completedSetUnit(target:string):'reps'|'seconds'{
  return isTimedExercise(target)?'seconds':'reps';
}

