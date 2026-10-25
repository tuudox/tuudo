window.StudyLeaderboard=(function(){
const key='vini-study-profile-v1',url='https://iqsuankjqwpklwvlnfgy.supabase.co',apiKey='sb_publishable_Mh-UmBxolwTHXueJ404v_A_V3DXvTHI';
function profile(){try{return JSON.parse(localStorage.getItem(key)||'null')}catch(e){return null}}
function newAttemptId(){return crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)})}
async function rpc(name,payload){const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:apiKey,'Content-Type':'application/json'},body:JSON.stringify(payload)});if(!r.ok)throw Error(name+' failed');return r.json().catch(()=>null)}
async function submit(p,subject,phase,correct,total,attemptId,passed){return rpc('submit_study_phase_attempt',{p_player_id:p.id,p_nickname:p.nickname,p_subject:subject,p_phase:phase,p_correct:correct,p_question_count:total,p_attempt_id:attemptId,p_passed:passed})}
async function ranking(subject){return rpc('get_study_leaderboard',{p_subject:subject})}
function display(value){return Number(value||0).toLocaleString('pt-BR',{maximumFractionDigits:1})}
function renderRows(list,rows){list.replaceChildren();rows.forEach((row,i)=>{const li=document.createElement('li');li.textContent=(i+1)+'. '+row.nickname+' — '+display(row.points)+' pontos · '+row.phases+' fase(s) · média geral '+display(row.accuracy)+'%';list.append(li)})}
function attach(subject,label){
 const p=profile();if(!p||!p.id||!p.nickname){location.replace('/estudos/vinicius/');return}
 const greet=document.createElement('p');greet.className='muted';greet.textContent='Estudando como '+p.nickname;document.querySelector('main').insertBefore(greet,document.getElementById('app'));
 const old=show;
 show=function(){
  old();
  if(index>=questions.length&&!document.getElementById('subjectRank'))mount(subject,label,p,Math.max(0,CFG.topics.indexOf(selected)),correct,questions.length,newAttemptId())
 }
}
function mount(subject,label,p,phase,correct,total,attemptId){
 const passed=subject==='verbos'?correct>=15:correct>=8;
 const pct=Math.round(correct*100/total);
 const card=document.createElement('section');card.id='subjectRank';card.className='panel';
 card.innerHTML='<h2>🏆 Ranking de '+label+'</h2><p>Nesta tentativa: <strong>'+correct+' de '+total+' ('+pct+'%)</strong>.</p><p>A média da fase considera acertos e erros de todas as tentativas até conquistá-la. Depois disso, novas rodadas servem para praticar, mas não alteram a pontuação desta fase.</p><p>O total soma as médias das fases; cada fase vale até 100 pontos. O ranking fica separado por matéria.</p><button class="primary" id="joinRank">'+(p.rankOptIn&&p.rankOptIn[subject]?'✓ Participando — registrar esta fase':'Participar e registrar esta fase')+'</button> <button class="primary" id="viewRank">Ver ranking parcial</button><p id="rankStatus" role="status" aria-live="polite"></p><ol id="rankList"></ol>';
 app.append(card);
 const status=document.getElementById('rankStatus'),join=document.getElementById('joinRank'),list=document.getElementById('rankList');
 async function refresh(){status.textContent='Carregando ranking…';try{const rows=await ranking(subject);renderRows(list,rows);status.textContent=rows.length?'Ranking atualizado.':'Ainda não há participantes nesta matéria.'}catch(e){status.textContent='Não foi possível carregar o ranking agora.'}}
 let sent=false;
 async function record(){
  if(sent)return;sent=true;join.disabled=true;status.textContent='Registrando a fase e atualizando a média…';
  try{const recorded=await submit(p,subject,phase,correct,total,attemptId,passed);await refresh();if(!recorded)status.textContent='Esta fase já foi conquistada ou esta tentativa já foi registrada. Rodadas extras não alteram o placar.'}
  catch(e){sent=false;join.disabled=false;status.textContent='Não foi possível registrar agora. Toque para tentar novamente.'}
 }
 join.onclick=()=>{p.rankOptIn=p.rankOptIn||{};p.rankOptIn[subject]=true;localStorage.setItem(key,JSON.stringify(p));join.textContent='✓ Participando — registrar esta fase';record()};
 document.getElementById('viewRank').onclick=refresh;
 if(p.rankOptIn&&p.rankOptIn[subject])record()
}
return{attach,profile,submit,ranking,newAttemptId}
})();