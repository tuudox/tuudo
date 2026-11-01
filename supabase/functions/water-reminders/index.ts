import {createClient} from '@supabase/supabase-js';
import webpush from 'web-push';

const url=Deno.env.get('SUPABASE_URL')||'';
const serviceRole=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const vapid=Deno.env.get('VAPID_PRIVATE_KEY')||'';
const publicKey='BNMNI3XGZQbj2GMDSBkv3x4wcPRcnaifMh2cEVYAygaXh-yB5LTo_2tp0acTIekThpIvz_pBvAUl72oQNMD-KOA';
const zone='America/Sao_Paulo';
type Preferences={user_id:string;enabled:boolean;target_ml:number;interval_minutes:number;start_time:string;end_time:string};
type Subscription={id:string;endpoint:string;subscription:Record<string,unknown>};
const admin=url&&serviceRole?createClient(url,serviceRole,{auth:{persistSession:false,autoRefreshToken:false}}):null;
function localParts(date=new Date()){const values=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);const part=(type:string)=>values.find(item=>item.type===type)?.value||'';return{date:`${part('year')}-${part('month')}-${part('day')}`,minute:Number(part('hour'))*60+Number(part('minute'))};}
function minutes(value:string){const match=/^(\d{2}):(\d{2})/.exec(value);return match?Number(match[1])*60+Number(match[2]):-1;}
function allowedEndpoint(endpoint:string){try{const host=new URL(endpoint);return host.protocol==='https:'&&(host.hostname==='fcm.googleapis.com'||host.hostname==='web.push.apple.com'||host.hostname.endsWith('.push.apple.com')||host.hostname==='updates.push.services.mozilla.com'||host.hostname.endsWith('.push.services.mozilla.com')||host.hostname.endsWith('.notify.windows.com'));}catch{return false;}}
Deno.serve(async request=>{
  if(request.method!=='POST')return new Response('Method not allowed',{status:405});
  if(!admin)return new Response('Unavailable',{status:503});
  const token=(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  if(!token)return new Response('Unauthorized',{status:401});
  const authorized=await admin.rpc('verify_push_cron_token',{candidate:token});
  if(authorized.error||authorized.data!==true)return new Response('Unauthorized',{status:401});
  if(!vapid)return Response.json({processed:false,reason:'push_not_configured'});
  webpush.setVapidDetails('https://tuudo-tuudox.vercel.app',publicKey,vapid);
  try{
    const now=localParts();
    const [prefsResult,subscriptionsResult]=await Promise.all([
      admin.from('water_preferences').select('user_id,enabled,target_ml,interval_minutes,start_time,end_time').eq('enabled',true),
      admin.from('web_push_subscriptions').select('id,user_id,endpoint,subscription'),
    ]);
    if(prefsResult.error||subscriptionsResult.error)throw new Error('water_reminder_data_read_failed');
    const subscriptionsByUser=new Map<string,Subscription[]>();
    for(const row of subscriptionsResult.data||[]){const item=row as Subscription&{user_id:string};if(!allowedEndpoint(item.endpoint))continue;subscriptionsByUser.set(item.user_id,[...(subscriptionsByUser.get(item.user_id)||[]),item]);}
    const eligible=(prefsResult.data||[]).map(row=>row as Preferences).filter(pref=>{const start=minutes(pref.start_time),end=minutes(pref.end_time),offset=now.minute-start;return start>=0&&end>start&&offset>=0&&offset<end-start&&offset%pref.interval_minutes<15&&(subscriptionsByUser.get(pref.user_id)||[]).length>0;});
    if(!eligible.length)return Response.json({sent:0});
    const todayStart=new Date(`${now.date}T00:00:00-03:00`).toISOString();
    const tomorrow=new Date(`${now.date}T12:00:00-03:00`);tomorrow.setUTCDate(tomorrow.getUTCDate()+1);const tomorrowKey=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(tomorrow);const tomorrowStart=new Date(`${tomorrowKey}T00:00:00-03:00`).toISOString();
    const intakes=await admin.from('water_intakes').select('user_id,amount_ml').in('user_id',eligible.map(item=>item.user_id)).gte('consumed_at',todayStart).lt('consumed_at',tomorrowStart);
    if(intakes.error)throw new Error('water_intake_read_failed');
    const totalByUser=new Map<string,number>();for(const item of intakes.data||[])totalByUser.set(item.user_id,(totalByUser.get(item.user_id)||0)+Number(item.amount_ml||0));
    let sent=0,removed=0;
    for(const pref of eligible){if((totalByUser.get(pref.user_id)||0)>=pref.target_ml)continue;const start=minutes(pref.start_time);const slotNumber=Math.floor((now.minute-start)/pref.interval_minutes);
      const claim=await admin.from('water_reminder_deliveries').insert({user_id:pref.user_id,local_date:now.date,slot_number:slotNumber});if(claim.error){if(claim.error.code==='23505')continue;throw new Error('water_reminder_claim_failed');}
      let delivered=false;
      for(const subscription of subscriptionsByUser.get(pref.user_id)||[]){try{await webpush.sendNotification(subscription.subscription,JSON.stringify({kind:'water-reminder',title:'Hora de se hidratar',body:'Pausa rápida: registre seu consumo de água no TUUDO.',url:'/agua',tag:`tuudo-water-${now.date}-${slotNumber}`}),{TTL:900,urgency:'normal'});sent++;delivered=true;}catch(error){const status=typeof error==='object'&&error&&'statusCode'in error?Number((error as{statusCode:unknown}).statusCode):0;if(status===404||status===410){await admin.from('web_push_subscriptions').delete().eq('id',subscription.id);removed++;}}}
      if(!delivered)await admin.from('water_reminder_deliveries').delete().eq('user_id',pref.user_id).eq('local_date',now.date).eq('slot_number',slotNumber);
    }
    return Response.json({sent,removed});
  }catch{return new Response('Water reminder delivery failed',{status:500});}
});
