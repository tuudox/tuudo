import type {CardioEntry} from './cardio';
import {validateCardio} from './cardio';
import {workoutDate} from './workout-analysis';
const nodes=(root:Document|Element,name:string)=>Array.from(root.getElementsByTagNameNS('*',name));
const first=(root:Document|Element,name:string)=>nodes(root,name)[0]?.textContent?.trim()||'';
const distance=(a:number[],b:number[])=>{const rad=Math.PI/180;const latitude=(b[0]-a[0])*rad,longitude=(b[1]-a[1])*rad;const h=Math.sin(latitude/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(longitude/2)**2;return 6371*2*Math.asin(Math.min(1,Math.sqrt(h)));};
export function parseCardioFile(text:string):CardioEntry[]{
  if(text.length>10000000||/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error('Escolha um GPX ou TCX sem declarações externas, com até 10 MB.');
  const document=new DOMParser().parseFromString(text,'application/xml');if(nodes(document,'parsererror').length)throw new Error('O arquivo XML não pôde ser lido.');
  const entries:CardioEntry[]=[];
  if(document.documentElement.localName.toLowerCase()==='gpx'){
    for(const track of nodes(document,'trk')){
      const times=nodes(track,'time').map(node=>Date.parse(node.textContent||'')).filter(Number.isFinite).sort((a,b)=>a-b);
      if(times.length<2)continue;
      let km=0;
      const valid=(point:number[])=>point.every(Number.isFinite)&&Math.abs(point[0])<=90&&Math.abs(point[1])<=180;
      for(const segment of nodes(track,'trkseg')){const points=nodes(segment,'trkpt').filter(node=>node.hasAttribute('lat')&&node.hasAttribute('lon')).map(node=>[Number(node.getAttribute('lat')),Number(node.getAttribute('lon'))]);for(let i=1;i<points.length;i++)if(valid(points[i-1])&&valid(points[i]))km+=distance(points[i-1],points[i]);}
      const startedAt=new Date(times[0]).toISOString();entries.push({id:crypto.randomUUID(),date:workoutDate(startedAt),mode:'Outro',minutes:Math.round((times[times.length-1]-times[0])/6000)/10,intensity:'Moderada',distanceKm:km>0?Math.round(km*100)/100:undefined,importKey:`gpx:${startedAt}`});
    }
  }else if(document.documentElement.localName==='TrainingCenterDatabase'){
    for(const activity of nodes(document,'Activity')){
      const startedAt=first(activity,'Id');if(!Number.isFinite(Date.parse(startedAt)))continue;
      const laps=nodes(activity,'Lap');const seconds=laps.reduce((sum,lap)=>sum+Number(first(lap,'TotalTimeSeconds')),0);const meters=laps.reduce((sum,lap)=>sum+Number(first(lap,'DistanceMeters')),0);
      const sport=activity.getAttribute('Sport');entries.push({id:crypto.randomUUID(),date:workoutDate(startedAt),mode:sport==='Running'?'Corrida':sport==='Biking'?'Bicicleta':'Outro',minutes:Math.round(seconds/6)/10,intensity:'Moderada',distanceKm:meters>0?Math.round(meters/10)/100:undefined,importKey:`tcx:${new Date(startedAt).toISOString()}`});
    }
  }
  if(!entries.length)throw new Error('Nenhuma atividade com duração válida foi encontrada. GPX precisa incluir horários; TCX precisa incluir voltas com duração.');
  const unique=[...new Map(entries.map(item=>[item.importKey,item])).values()];validateCardio(unique);return unique;
}
