export const cardioModes=['Caminhada','Corrida','Bicicleta','Esteira','Elíptico','Escada','Outro'] as const;
export type CardioEntry={id:string;importKey?:string;date:string;mode:typeof cardioModes[number];minutes:number;intensity:'Leve'|'Moderada'|'Intensa';distanceKm?:number;speedKmh?:number;inclinePercent?:number;heartRate?:number;placement?:'independent'|'before'|'after';workoutTitle?:string};
export function validateCardio(value:unknown):asserts value is CardioEntry[]{
  if(!Array.isArray(value)||value.length>10000)throw new Error('Histórico de cardio inválido.');
  const ids=new Set<string>();
  for(const item of value as CardioEntry[]){
    if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||typeof item.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(item.date)||!Number.isFinite(Date.parse(item.date+'T12:00:00Z'))||new Date(item.date+'T12:00:00Z').toISOString().slice(0,10)!==item.date||!cardioModes.includes(item.mode)||!['Leve','Moderada','Intensa'].includes(item.intensity)||!Number.isFinite(item.minutes)||item.minutes<=0||item.minutes>1440||item.distanceKm!==undefined&&(!Number.isFinite(item.distanceKm)||item.distanceKm<=0||item.distanceKm>2000)||item.speedKmh!==undefined&&(!Number.isFinite(item.speedKmh)||item.speedKmh<=0||item.speedKmh>150)||item.inclinePercent!==undefined&&(!Number.isFinite(item.inclinePercent)||item.inclinePercent<0||item.inclinePercent>50)||item.heartRate!==undefined&&(!Number.isInteger(item.heartRate)||item.heartRate<30||item.heartRate>250))throw new Error('Confira data, duração, distância e detalhes do cardio.');
    if(item.importKey!==undefined&&(typeof item.importKey!=='string'||item.importKey.length>200))throw new Error('Identificador de importação inválido.');
    ids.add(item.id);
    for(const [value,min,max] of [[item.speedKmh,0.1,150],[item.inclinePercent,0,50],[item.heartRate,30,250]])if(value!==undefined&&(!Number.isFinite(value)||value<min!||value>max!))throw new Error('Velocidade, inclinação ou frequência cardíaca inválida.');
    if(item.placement!==undefined&&!['independent','before','after'].includes(item.placement))throw new Error('Vínculo do cardio inválido.');
    if(item.workoutTitle!==undefined&&(typeof item.workoutTitle!=='string'||item.workoutTitle.length>100))throw new Error('Ficha vinculada inválida.');
  }
}
