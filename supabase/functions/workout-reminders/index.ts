import {createClient} from '@supabase/supabase-js';
import webpush from 'web-push';
const url=Deno.env.get('SUPABASE_URL')||'';
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const vapid=Deno.env.get('VAPID_PRIVATE_KEY')||'';
const publicKey='BNMNI3XGZQbj2GMDSBkv3x4wcPRcnaifMh2cEVYAygaXh-yB5LTo_2tp0acTIekThpIvz_pBvAUl72oQNMD-KOA';
type Session={id:string;restUntil?:number;finishedAt?:string;pausedRestSeconds?:number};
function due(session:Session){return !session.finishedAt&&session.pausedRestSeconds===undefined&&typeof session.restUntil==='number'&&Number.isFinite(session.restUntil)&&session.restUntil<=Date.now()&&session.restUntil>Date.now()-900000;}
function allowedEndpoint(endpoint:string){try{const u=new URL(endpoint);return u.protocol==='https:'&&(u.hostname==='fcm.googleapis.com'||u.hostname==='web.push.apple.com'||u.hostname.endsWith('.push.apple.com')||u.hostname==='updates.push.services.mozilla.com'||u.hostname.endsWith('.push.services.mozilla.com')||u.hostname.endsWith('.notify.windows.com'));}catch{return false;}}
Deno.serve(async request=>{
  if(request.method!=='POST')return new Response('Method not allowed',{status:405});
  if(!url||!secret)return new Response('Unavailable',{status:503});
  const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  // Avoid regex escaping differences when this function is deployed through
  // the Supabase API. The cron sends `Bearer <secret>`; preserve the secret
  // exactly and remove only the standard scheme prefix.
  const authorization=(request.headers.get('Authorization')||'').trim();
  const token=authorization.toLowerCase().startsWith('bearer ')?authorization.slice(7).trim():authorization;
  const auth=await admin.rpc('verify_push_cron_token',{candidate:token});
  if(auth.error||auth.data!==true)return new Response('Unauthorized',{status:401});
  if(!vapid)return Response.json({sent:0,reason:'push_not_configured'});
  webpush.setVapidDetails('https://tuudo-tuudox.vercel.app',publicKey,vapid);
  try{
    const plans=await admin.from('training_plans').select('user_id,state').eq('state->>workoutReminders','true');
    if(plans.error)throw plans.error;
    let sent=0;
    for(const plan of plans.data||[]){
      if(!Array.isArray(plan.state?.sessions))continue;
      for(const session of plan.state.sessions as Session[]){
        if(!session||typeof session.id!=='string'||session.id.length>80||!due(session))continue;
        const eventKey=`${session.id}:${session.restUntil}`;
        const claim=await admin.from('workout_reminder_deliveries').insert({user_id:plan.user_id,event_key:eventKey});
        if(claim.error){if(claim.error.code==='23505')continue;throw claim.error;}
        const fresh=await admin.from('training_plans').select('state').eq('user_id',plan.user_id).maybeSingle();
        if(fresh.error){await admin.from('workout_reminder_deliveries').delete().eq('user_id',plan.user_id).eq('event_key',eventKey);throw fresh.error;}
        const latest=fresh.data?.state?.sessions?.find((item:Session)=>item.id===session.id) as Session|undefined;
        if(!fresh.data?.state?.workoutReminders||!latest||latest.restUntil!==session.restUntil||!due(latest))continue;
        const subscriptions=await admin.from('web_push_subscriptions').select('id,endpoint,subscription').eq('user_id',plan.user_id);
        if(subscriptions.error){await admin.from('workout_reminder_deliveries').delete().eq('user_id',plan.user_id).eq('event_key',eventKey);throw subscriptions.error;}
        let delivered=false;
        for(const subscription of subscriptions.data||[]){
          if(!allowedEndpoint(subscription.endpoint))continue;
          try{await webpush.sendNotification(subscription.subscription,JSON.stringify({kind:'workout-rest',title:'Seu descanso terminou',body:'Quando estiver pronto, retome a próxima série no TUUDO.',url:'/treinos',tag:`tuudo-workout-${session.id}`}),{TTL:900,urgency:'high'});sent++;delivered=true;}catch(error){const status=typeof error==='object'&&error&&'statusCode' in error?Number(error.statusCode):0;if(status===404||status===410)await admin.from('web_push_subscriptions').delete().eq('id',subscription.id);}
        }
        if(!delivered)await admin.from('workout_reminder_deliveries').delete().eq('user_id',plan.user_id).eq('event_key',eventKey);
      }
    }
    return Response.json({sent});
  }catch{return new Response('Reminder delivery failed',{status:500});}
});
