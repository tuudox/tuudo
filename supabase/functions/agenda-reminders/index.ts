import {createClient} from '@supabase/supabase-js';
import webpush from 'web-push';

const url=Deno.env.get('SUPABASE_URL')||'';
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const vapid=Deno.env.get('VAPID_PRIVATE_KEY')||'';
const publicKey='BNMNI3XGZQbj2GMDSBkv3x4wcPRcnaifMh2cEVYAygaXh-yB5LTo_2tp0acTIekThpIvz_pBvAUl72oQNMD-KOA';
type AgendaEvent={id:string;user_id:string;title:string;starts_at:string;reminder_minutes:number|null};
function allowedEndpoint(endpoint:string){try{const u=new URL(endpoint);return u.protocol==='https:'&&(u.hostname==='fcm.googleapis.com'||u.hostname==='web.push.apple.com'||u.hostname.endsWith('.push.apple.com')||u.hostname==='updates.push.services.mozilla.com'||u.hostname.endsWith('.push.services.mozilla.com')||u.hostname.endsWith('.notify.windows.com'));}catch{return false;}}
function localDate(value:string){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));const part=(name:string)=>parts.find(item=>item.type===name)?.value||'';return `${part('year')}-${part('month')}-${part('day')}`;}

Deno.serve(async request=>{
  if(request.method!=='POST')return new Response('Method not allowed',{status:405});
  if(!url||!secret)return new Response('Unavailable',{status:503});
  const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const token=(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  const auth=await admin.rpc('verify_push_cron_token',{candidate:token});
  if(auth.error||auth.data!==true)return new Response('Unauthorized',{status:401});
  if(!vapid)return Response.json({sent:0,reason:'push_not_configured'});
  webpush.setVapidDetails('https://tuudo-tuudox.vercel.app',publicKey,vapid);
  try{
    const now=Date.now();
    const rows=await admin.from('agenda_events').select('id,user_id,title,starts_at,reminder_minutes').not('reminder_minutes','is',null).gte('starts_at',new Date(now-60_000).toISOString()).lte('starts_at',new Date(now+61*60_000).toISOString());
    if(rows.error)throw rows.error;
    let sent=0;
    for(const event of (rows.data||[]) as AgendaEvent[]){
      if(event.reminder_minutes===null)continue;
      const starts=Date.parse(event.starts_at),remindAt=starts-event.reminder_minutes*60_000;
      if(!Number.isFinite(starts)||remindAt>now||remindAt<=now-120_000)continue;
      const claim=await admin.from('agenda_reminder_deliveries').insert({user_id:event.user_id,event_id:event.id,starts_at:event.starts_at});
      if(claim.error){if(claim.error.code==='23505')continue;throw claim.error;}
      const fresh=await admin.from('agenda_events').select('title,starts_at,reminder_minutes').eq('id',event.id).eq('user_id',event.user_id).maybeSingle();
      if(fresh.error||!fresh.data||fresh.data.starts_at!==event.starts_at||fresh.data.reminder_minutes!==event.reminder_minutes){await admin.from('agenda_reminder_deliveries').delete().eq('user_id',event.user_id).eq('event_id',event.id).eq('starts_at',event.starts_at);continue;}
      const subscriptions=await admin.from('web_push_subscriptions').select('id,endpoint,subscription').eq('user_id',event.user_id);
      if(subscriptions.error)throw subscriptions.error;
      let delivered=false;
      for(const subscription of subscriptions.data||[]){
        if(!allowedEndpoint(subscription.endpoint))continue;
        try{
          await webpush.sendNotification(subscription.subscription,JSON.stringify({kind:'agenda-event',title:'Lembrete do TUUDO',body:fresh.data.title,url:`/agenda?date=${localDate(fresh.data.starts_at)}`,tag:`tuudo-agenda-${event.id}`}),{TTL:300,urgency:'high'});
          sent++;delivered=true;
        }catch(error){const status=typeof error==='object'&&error&&'statusCode' in error?Number(error.statusCode):0;if(status===404||status===410)await admin.from('web_push_subscriptions').delete().eq('id',subscription.id);}
      }
      if(!delivered)await admin.from('agenda_reminder_deliveries').delete().eq('user_id',event.user_id).eq('event_id',event.id).eq('starts_at',event.starts_at);
    }
    return Response.json({sent});
  }catch{return new Response('Agenda reminder delivery failed',{status:500});}
});
