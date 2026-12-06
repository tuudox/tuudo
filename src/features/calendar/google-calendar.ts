export const CALENDAR_SCOPE='https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events.readonly';
export const CALENDAR_ZONE='America/Sao_Paulo';
export type GoogleCalendar={id:string;name:string;primary:boolean};
export type CalendarEvent={id:string;calendarId:string;calendarName:string;title:string;start:string;end:string;allDay:boolean;location:string;url?:string};
type ApiEvent={id?:string;summary?:string;status?:string;start?:{date?:string;dateTime?:string};end?:{date?:string;dateTime?:string};location?:string;htmlLink?:string;attendees?:{self?:boolean;responseStatus?:string}[]};
export class CalendarApiError extends Error {status:number;constructor(status:number){super(status===401?'Sua autorização expirou. Conecte o Google novamente.':status===403?'O Google não permitiu consultar a agenda. Confira a permissão de leitura e a configuração da integração.':'Não foi possível consultar o Google Agenda. Tente novamente.');this.status=status;}}
export function calendarDate(now=new Date()){
  const p=new Intl.DateTimeFormat('en-CA',{timeZone:CALENDAR_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const part=(type:string)=>p.find(x=>x.type===type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function midnight(date:string){
  const [year,month,day]=date.split('-').map(Number);
  const wall=Date.UTC(year,month-1,day);let instant=wall;
  for(let i=0;i<3;i++){
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:CALENDAR_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant));
    const n=(type:string)=>Number(parts.find(p=>p.type===type)!.value);
    const offset=Date.UTC(n('year'),n('month')-1,n('day'),n('hour'),n('minute'),n('second'))-instant;
    instant=wall-offset;
  }
  return new Date(instant).toISOString();
}
export function calendarDateTime(date:string,time:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error('Escolha uma data e um horário válidos.');
  const [year,month,day]=date.split('-').map(Number),[hour,minute]=time.split(':').map(Number);
  const wall=Date.UTC(year,month-1,day,hour,minute);let instant=wall;
  for(let i=0;i<3;i++){
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:CALENDAR_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant));
    const n=(type:string)=>Number(parts.find(p=>p.type===type)!.value);
    instant=wall-(Date.UTC(n('year'),n('month')-1,n('day'),n('hour'),n('minute'),n('second'))-instant);
  }
  const check=new Intl.DateTimeFormat('en-CA',{timeZone:CALENDAR_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant));
  const value=(type:string)=>check.find(p=>p.type===type)!.value;
  if(`${value('year')}-${value('month')}-${value('day')}T${value('hour')}:${value('minute')}`!==`${date}T${time}`)throw new Error('Esse horário não existe no fuso de Brasília.');
  return new Date(instant).toISOString();
}
export function dayRange(date:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)throw new Error('Escolha uma data válida.');
  const next=new Date(date+'T12:00:00Z');next.setUTCDate(next.getUTCDate()+1);
  return {timeMin:midnight(date),timeMax:midnight(next.toISOString().slice(0,10)),timeZone:CALENDAR_ZONE};
}
async function pages<T>(path:string,params:Record<string,string>,token:string,signal?:AbortSignal,request:typeof fetch=fetch):Promise<T[]>{
  const items:T[]=[];let pageToken:string|undefined;
  for(let page=0;page<100;page++){
    const url=new URL('https://www.googleapis.com/calendar/v3/'+path);
    Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
    if(pageToken)url.searchParams.set('pageToken',pageToken);
    const response=await request(url,{headers:{Authorization:`Bearer ${token}`},signal,cache:'no-store',credentials:'omit'});
    if(!response.ok)throw new CalendarApiError(response.status);
    const data=await response.json() as {items?:T[];nextPageToken?:string};
    if(data.items&&!Array.isArray(data.items))throw new Error('O Google retornou uma resposta inválida.');
    items.push(...(data.items||[]));pageToken=data.nextPageToken;
    if(!pageToken)return items;
  }
  throw new Error('Há muitos registros para esta consulta. Escolha menos calendários.');
}
export async function listCalendars(token:string,signal?:AbortSignal,request:typeof fetch=fetch):Promise<GoogleCalendar[]>{
  const rows=await pages<{id?:string;summary?:string;summaryOverride?:string;primary?:boolean;deleted?:boolean}>('users/me/calendarList',{maxResults:'250',showHidden:'false',showDeleted:'false',fields:'items(id,summary,summaryOverride,primary,deleted),nextPageToken'},token,signal,request);
  return rows.filter(r=>r.id&&!r.deleted).map(r=>({id:r.id!,name:r.summaryOverride||r.summary||'Calendário sem nome',primary:!!r.primary}));
}
export function normalizeEvent(event:ApiEvent,calendar:GoogleCalendar):CalendarEvent|null{
  if(!event.id||event.status==='cancelled'||event.attendees?.some(a=>a.self&&a.responseStatus==='declined'))return null;
  const allDay=!!event.start?.date,start=event.start?.date||event.start?.dateTime,end=event.end?.date||event.end?.dateTime;
  if(!start||!end||!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end))||end<=start&&allDay||!allDay&&Date.parse(end)<=Date.parse(start))return null;
  let url:string|undefined;
  try{const candidate=new URL(event.htmlLink||'');if(candidate.protocol==='https:'&&(candidate.hostname==='calendar.google.com'||candidate.hostname==='www.google.com'&&candidate.pathname.startsWith('/calendar/')))url=candidate.href;}catch{/* An event link is optional. */}
  return {id:calendar.id+':'+event.id,calendarId:calendar.id,calendarName:calendar.name,title:event.summary||'Compromisso sem título',start,end,allDay,location:event.location||'',url};
}
export async function listDayEvents(token:string,calendars:GoogleCalendar[],date:string,signal?:AbortSignal,request:typeof fetch=fetch){
  const result=await Promise.all(calendars.map(async calendar=>{
    const rows=await pages<ApiEvent>('calendars/'+encodeURIComponent(calendar.id)+'/events',{...dayRange(date),singleEvents:'true',orderBy:'startTime',showDeleted:'false',maxResults:'250',fields:'items(id,summary,status,start,end,location,htmlLink,attendees(self,responseStatus)),nextPageToken'},token,signal,request);
    return rows.map(r=>normalizeEvent(r,calendar)).filter((r):r is CalendarEvent=>r!==null);
  }));
  return [...new Map(result.flat().map(e=>[e.id,e])).values()].sort((a,b)=>Number(b.allDay)-Number(a.allDay)||Date.parse(a.start)-Date.parse(b.start)||a.title.localeCompare(b.title));
}
export function eventTime(event:CalendarEvent){return event.allDay?'Dia inteiro':new Intl.DateTimeFormat('pt-BR',{timeZone:CALENDAR_ZONE,hour:'2-digit',minute:'2-digit'}).format(new Date(event.start));}
export function eventDuration(event:CalendarEvent){
  if(event.allDay)return 'Dia inteiro';
  const minutes=Math.round((Date.parse(event.end)-Date.parse(event.start))/60000);
  return minutes<60?`${minutes} min`:`${Math.floor(minutes/60)} h${minutes%60?' '+minutes%60+' min':''}`;
}
