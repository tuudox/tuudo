export type ShiftProfile={id:string;name:string;color:string};
export type ShiftType={id:string;profileId:string;name:string;color:string};
export type ShiftPhase={typeId:string;days:number;calendarLabel?:string;showOnCalendar?:boolean};
export type ShiftRule={id:string;profileId:string;name:string;startsOn:string;endsOn:string|null;phases:ShiftPhase[]};
export type ShiftEntry={id:string;profileId:string;typeId:string;date:string;notes:string};
export type ShiftOverride={id:string;ruleId:string;date:string;typeId:string|null;notes:string;cancelled:boolean};
export type ShiftPlannerData={profiles:ShiftProfile[];types:ShiftType[];rules:ShiftRule[];events:ShiftEntry[];overrides:ShiftOverride[]};
export type GeneratedShift={id:string;profileId:string;typeId:string;date:string;notes:string;source:'rule'|'manual';ruleId?:string;calendarLabel?:string;showOnCalendar?:boolean};

const colors=['#54C6A5','#F5AA4A','#67BDEB','#D49CEB','#EF827A','#8DB8F4','#D5BE65'];
const id=()=>crypto.randomUUID();
export function defaultShiftPlanner():ShiftPlannerData{
  const profiles:ShiftProfile[]=[{id:'mine',name:'Minha escala',color:'#54C6A5'},{id:'alexandra',name:'Alexandra',color:'#F5AA4A'},{id:'vinicius',name:'Com Vinícius',color:'#67BDEB'}];
  const definitions=[['Embarque','mine','#54C6A5'],['Folga','mine','#67BDEB'],['Escritório','mine','#D49CEB'],['Trabalho','alexandra','#F5AA4A'],['Folga','alexandra','#67BDEB'],['Dia com Vinícius','vinicius','#F5AA4A']];
  const types=definitions.map(([name,profileId,color])=>({id:id(),name,profileId,color}));
  return{profiles,types,rules:[],events:[],overrides:[]};
}
export function isShiftPlannerData(value:unknown):value is ShiftPlannerData{
  if(!value||typeof value!=='object')return false;
  const data=value as Partial<ShiftPlannerData>;
  return ['profiles','types','rules','events','overrides'].every(key=>Array.isArray(data[key as keyof ShiftPlannerData]));
}
export function monthDate(year:number,month:number,day:number){return `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;}
export function shiftMonthDays(year:number,month:number){
  const first=new Date(year,month,1,12),offset=(first.getDay()+6)%7,start=new Date(year,month,1-offset,12);
  return Array.from({length:42},(_,i)=>{const date=new Date(start);date.setDate(start.getDate()+i);return monthDate(date.getFullYear(),date.getMonth(),date.getDate());});
}
export function generateShifts(data:ShiftPlannerData,from:string,to:string,profileId?:string):GeneratedShift[]{
  const overrides=new Map(data.overrides.map(item=>[`${item.ruleId}:${item.date}`,item]));
  const result:GeneratedShift[]=[];
  for(const rule of data.rules){
    if(profileId&&rule.profileId!==profileId)continue;
    const sequence=rule.phases.flatMap((phase,index)=>Array.from({length:phase.days},()=>({phase,index})));
    if(!sequence.length)continue;
    const start=new Date(`${rule.startsOn}T12:00:00`),end=rule.endsOn?new Date(`${rule.endsOn}T12:00:00`):new Date(`${to}T12:00:00`);
    const lower=new Date(`${from}T12:00:00`),upper=new Date(`${to}T12:00:00`);
    let cursor=new Date(start);
    if(cursor<lower)cursor=new Date(lower);
    while(cursor<=upper&&cursor<=end){
      const date=monthDate(cursor.getFullYear(),cursor.getMonth(),cursor.getDate()),override=overrides.get(`${rule.id}:${date}`);
      const dayIndex=(value:string)=>{const [y,m,d]=value.split('-').map(Number);return Date.UTC(y,m-1,d)/86400000;};
      const delta=dayIndex(date)-dayIndex(rule.startsOn),phase=sequence[((delta%sequence.length)+sequence.length)%sequence.length];
      if(!override?.cancelled){
        const typeId=override?.typeId||phase.phase.typeId,type=data.types.find(item=>item.id===typeId);
        const isOffDay=/folga|descanso/i.test(type?.name||'');
        const ruleLabel=/^escala(?:\s|$)/i.test(rule.name.trim())?type?.name||rule.name:rule.name;
        result.push({id:`${rule.id}:${date}`,profileId:rule.profileId,typeId,date,notes:override?.notes||'',source:'rule',ruleId:rule.id,calendarLabel:phase.phase.calendarLabel?.trim()||ruleLabel,showOnCalendar:phase.phase.showOnCalendar??!isOffDay});
      }
      cursor.setDate(cursor.getDate()+1);
    }
  }
  for(const event of data.events){if((!profileId||event.profileId===profileId)&&event.date>=from&&event.date<=to)result.push({...event,source:'manual'});}
  return result.sort((a,b)=>a.date.localeCompare(b.date));
}
export function newShiftId(){return id();}
export function nextShiftColor(count:number){return colors[count%colors.length];}
export function exportShiftsIcs(data:ShiftPlannerData,events:GeneratedShift[],calendarName:string,reminderBeforeHours=0){
  const escape=(value:string)=>[...value].filter(character=>{const code=character.charCodeAt(0);return !(code<=8||code===11||code===12||(code>=14&&code<=31)||code===127);}).join('').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const date=(value:string)=>value.replaceAll('-','');
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const fold=(line:string)=>{const parts:string[]=[];let part='',bytes=0;for(const character of line){const size=new TextEncoder().encode(character).length;if(bytes+size>72){parts.push(part);part=` ${character}`;bytes=size+1;}else{part+=character;bytes+=size;}}parts.push(part);return parts.join('\r\n');};
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TUUDO//Escalas//PT-BR','CALSCALE:GREGORIAN','METHOD:PUBLISH',`X-WR-CALNAME:${escape(calendarName)}`];
  for(const event of events){
    const type=data.types.find(item=>item.id===event.typeId),profile=data.profiles.find(item=>item.id===event.profileId);
    if(!type||!profile)continue;
    const end=new Date(`${event.date}T12:00:00`);end.setDate(end.getDate()+1);
    lines.push('BEGIN:VEVENT',`UID:${escape(event.id)}@tuudo.app`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${date(event.date)}`,`DTEND;VALUE=DATE:${date(`${end.getFullYear()}-${String(end.getMonth()+1).padStart(2,'0')}-${String(end.getDate()).padStart(2,'0')}`)}`,`SUMMARY:${escape(`${type.name} · ${profile.name}`)}`,`CATEGORIES:${escape(profile.name)},${escape(type.name)}`);
    if(event.notes)lines.push(`DESCRIPTION:${escape(event.notes)}`);
    if(reminderBeforeHours>0)lines.push('BEGIN:VALARM',`TRIGGER:-PT${reminderBeforeHours}H`,'ACTION:DISPLAY',`DESCRIPTION:${escape(`${type.name} · ${profile.name}`)}`,'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n')+'\r\n';
}
