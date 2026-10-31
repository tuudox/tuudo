window.StudyLeaderboard=(function(){
const key='vini-study-profile-v1',url='https://iqsuankjqwpklwvlnfgy.supabase.co',apiKey='sb_publishable_Mh-UmBxolwTHXueJ404v_A_V3DXvTHI';
function profile(){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
async function rpc(name,payload){const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:apiKey,'Content-Type':'application/json'},body:JSON.stringify(payload)});if(!r.ok)throw Error(name+' failed');return r.json().catch(()=>null)}
async function ranking(subject){return rpc('get_study_leaderboard',{p_subject:subject})}
function display(value){return Number(value||0).toLocaleString('pt-BR',{maximumFractionDigits:1})}
function renderRows(list,rows){list.replaceChildren();rows.forEach((row,i)=>{const li=document.createElement('li');li.textContent=(i+1)+'. '+row.nickname+' — '+display(row.points)+' pontos · '+row.phases+' fase(s) · média geral '+display(row.accuracy)+'%';list.append(li)})}
function attach(subject,label){
 const p=profile();if(!p||!p.id||!p.nickname){location.replace('/estudos/vinicius/');return}
 const greet=document.createElement('p');greet.className='muted';greet.textContent='Estudando como '+p.nickname;document.querySelector('main').insertBefore(greet,document.getElementById('app'));
 const old=show;
 show=function(){
  old();
  if(index>=questions.length&&!document.getElementById('subjectRank'))mount(subject,label,correct,questions.length)
 }
}
function mount(subject,label,correct,total){
 const card=document.createElement('section');card.id='subjectRank';card.className='panel';
 card.innerHTML='<h2>🏆 Ranking de '+label+'</h2><p>Nesta tentativa: <strong>'+correct+' de '+total+' ('+Math.round(correct*100/total)+'%)</strong>.</p><p>Seu progresso continua salvo neste navegador. O placar está temporariamente em modo de consulta enquanto reforçamos a validação das pontuações.</p><button class="primary" id="viewRank">Ver ranking parcial</button><p id="rankStatus" role="status" aria-live="polite"></p><ol id="rankList"></ol>';
 app.append(card);
 const status=document.getElementById('rankStatus'),list=document.getElementById('rankList');
 async function refresh(){status.textContent='Carregando ranking…';try{const rows=await ranking(subject);renderRows(list,rows);status.textContent=rows.length?'Ranking atualizado.':'Ainda não há participantes nesta matéria.'}catch{status.textContent='Não foi possível carregar o ranking agora.'}}
 document.getElementById('viewRank').onclick=refresh;
}
return{attach,profile,ranking}
})();
