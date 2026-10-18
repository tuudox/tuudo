import {useEffect,useRef,useState} from 'react';
import {CALENDAR_SCOPE,CalendarApiError,calendarDate,listCalendars,listDayEvents,type CalendarEvent,type GoogleCalendar} from './google-calendar';
import {loadGoogleIdentity} from './google-identity';

const clientId=import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim()||'';
const tokenKey=(userId:string)=>`tuudo.google.calendar.token.${userId}`;
export function useGoogleCalendar(userId?:string){
  const configured=!!clientId;
  const [sdkReady,setSdkReady]=useState(false);
  const [sdkAttempt,setSdkAttempt]=useState(0);
  const [token,setToken]=useState<{value:string;expiresAt:number}|null>(null);
  const [calendars,setCalendars]=useState<GoogleCalendar[]>([]);
  const [selected,setSelected]=useState<string[]>([]);
  const [events,setEvents]=useState<CalendarEvent[]>([]);
  const [loadedDate,setLoadedDate]=useState('');
  const [error,setError]=useState('');
  const [connecting,setConnecting]=useState(false);
  const [silentConnecting,setSilentConnecting]=useState(false);
  const [loadingCalendars,setLoadingCalendars]=useState(false);
  const [loadingEvents,setLoadingEvents]=useState(false);
  const [refreshCount,setRefreshCount]=useState(0);
  const [now,setNow]=useState(()=>Date.now());
  const date=calendarDate(new Date(now));
  const mounted=useRef(true);
  const authGeneration=useRef(0);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    if(!userId)return;
    try{
      const raw=localStorage.getItem(tokenKey(userId));
      const saved=raw?JSON.parse(raw) as {value?:unknown;expiresAt?:unknown}:null;
      if(typeof saved?.value==='string'&&typeof saved.expiresAt==='number'&&saved.expiresAt>Date.now()+30000)setToken({value:saved.value,expiresAt:saved.expiresAt});
      else localStorage.removeItem(tokenKey(userId));
    }catch{/* Storage may be unavailable or contain an invalid previous value. */}
  },[userId]);
  useEffect(()=>{
    if(!userId)return;
    try{if(token)localStorage.setItem(tokenKey(userId),JSON.stringify(token));else localStorage.removeItem(tokenKey(userId));}catch{/* Private browsing may deny local storage. */}
  },[token,userId]);
  useEffect(()=>{
    if(!userId||!configured)return;
    let active=true;
    void loadGoogleIdentity().then(()=>{if(active)setSdkReady(true);}).catch(e=>{if(active)setError(e.message);});
    return()=>{active=false;};
  },[userId,configured,sdkAttempt]);
  useEffect(()=>{
    if(!userId||!sdkReady||!window.google||token)return;
    let active=true;
    try{const sdk=window.google.accounts.oauth2;const generation=++authGeneration.current;setSilentConnecting(true);const client=sdk.initTokenClient({client_id:clientId,scope:CALENDAR_SCOPE,include_granted_scopes:true,callback:response=>{
      if(!active||!mounted.current||generation!==authGeneration.current)return;
      setSilentConnecting(false);
      if(response.error||!response.access_token||!sdk.hasGrantedAllScopes(response,...CALENDAR_SCOPE.split(' ')))return;
      setError('');setEvents([]);setCalendars([]);setSelected([]);setLoadingCalendars(true);setToken({value:response.access_token,expiresAt:Date.now()+Math.max(1,Math.min(Number(response.expires_in)||3600,86400)-30)*1000});
    },error_callback:()=>{if(active)setSilentConnecting(false);}});client.requestAccessToken({prompt:''});}catch{setSilentConnecting(false);/* Silent renewal is best effort; the visible button remains available. */}
    return()=>{active=false;};
  },[userId,sdkReady,token]);
  useEffect(()=>{
    const update=()=>setNow(Date.now());
    const interval=window.setInterval(update,60000);window.addEventListener('focus',update);
    return()=>{window.clearInterval(interval);window.removeEventListener('focus',update);};
  },[]);
  useEffect(()=>{
    if(!token)return;
    const timer=window.setTimeout(()=>{setToken(null);setEvents([]);setCalendars([]);setError('Sua autorização expirou. Conecte o Google novamente.');},Math.max(0,token.expiresAt-Date.now()));
    return()=>window.clearTimeout(timer);
  },[token]);
  useEffect(()=>{
    if(!token)return;
    const abort=new AbortController();
    void listCalendars(token.value,abort.signal).then(rows=>{
      if(abort.signal.aborted)return;
      setCalendars(rows);
      const preferred=rows.find(c=>c.name.toLocaleLowerCase('pt-BR')==='marcio vinicius')||rows.find(c=>c.primary);
      setSelected(preferred?[preferred.id]:[]);setLoadingEvents(rows.length>0);
    }).catch(e=>{if(!abort.signal.aborted){setError(e instanceof Error?e.message:'Não foi possível listar seus calendários.');if(e instanceof CalendarApiError&&e.status===401)setToken(null);}}).finally(()=>{if(!abort.signal.aborted)setLoadingCalendars(false);});
    return()=>abort.abort();
  },[token]);
  useEffect(()=>{
    if(!token||!calendars.length)return;
    const abort=new AbortController();
    void listDayEvents(token.value,calendars.filter(c=>selected.includes(c.id)),date,abort.signal).then(rows=>{if(!abort.signal.aborted){setEvents(rows);setLoadedDate(date);}}).catch(e=>{if(!abort.signal.aborted){setError(e instanceof Error?e.message:'Não foi possível consultar os compromissos.');if(e instanceof CalendarApiError&&e.status===401){setToken(null);setCalendars([]);}}}).finally(()=>{if(!abort.signal.aborted)setLoadingEvents(false);});
    return()=>abort.abort();
  },[token,calendars,selected,date,refreshCount]);
  function connect(){
    if(!userId||!sdkReady||!window.google)return;
    const generation=++authGeneration.current;
    setConnecting(true);setError('');
    try{const sdk=window.google.accounts.oauth2;
      const client=sdk.initTokenClient({client_id:clientId,scope:CALENDAR_SCOPE,include_granted_scopes:true,callback:response=>{
        if(!mounted.current||generation!==authGeneration.current)return;
        setConnecting(false);
        if(response.error||!response.access_token||!sdk.hasGrantedAllScopes(response,...CALENDAR_SCOPE.split(' '))){setError('A leitura da agenda não foi autorizada. Você pode tentar novamente e permitir a consulta.');return;}
        setEvents([]);setCalendars([]);setSelected([]);setLoadingCalendars(true);
        setToken({value:response.access_token,expiresAt:Date.now()+Math.max(1,Math.min(Number(response.expires_in)||3600,86400)-30)*1000});
      },error_callback:e=>{if(mounted.current&&generation===authGeneration.current){setConnecting(false);setError(e.type==='popup_closed'?'A conexão foi cancelada. Seus calendários não foram alterados.':'O navegador bloqueou a janela do Google. Permita a abertura e tente novamente.');}}});
      client.requestAccessToken({prompt:'select_account'});
    }catch{setConnecting(false);setError('Não foi possível abrir a conexão Google. Tente novamente.');}
  }
  function disconnect(){authGeneration.current++;setToken(null);setEvents([]);setCalendars([]);setSelected([]);setConnecting(false);setLoadingCalendars(false);setLoadingEvents(false);setError('');}
  return {configured,sdkReady,connected:!!token,connecting,silentConnecting,loading:!!token&&(loadingCalendars||loadingEvents||!error&&calendars.length>0&&loadedDate!==date),calendars,selected,events:loadedDate===date?events:[],error,date,now,connect,disconnect,
    select:(ids:string[])=>{setEvents([]);setError('');setLoadingEvents(true);setSelected(ids.filter(id=>calendars.some(c=>c.id===id)));},
    refresh:()=>{if(!sdkReady){setError('');setSdkAttempt(n=>n+1);}else if(!token)connect();else if(!calendars.length){setLoadingCalendars(true);setError('');setToken({...token});}else{setLoadingEvents(true);setEvents([]);setError('');setRefreshCount(n=>n+1);}},
  };
}
export type GoogleCalendarState=ReturnType<typeof useGoogleCalendar>;
