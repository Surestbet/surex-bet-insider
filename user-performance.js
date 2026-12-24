(function(){
 if(!window.supabase)return;
 const db=window.supabase.createClient('https://vqdchidrwbfumprwoljz.supabase.co','sb_publishable_i8qx_qHb4MVD9gFZtWyf2w_LX6nBOX1');
 const $=id=>document.getElementById(id);
 const money=n=>'₦'+Number(n||0).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2});
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const style=document.createElement('style');style.textContent=`
 #surexPerformanceSection .perf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0}
 #surexPerformanceSection .perf-stat{background:#10233d;border:1px solid #354d6c;border-radius:12px;padding:13px;min-width:0}
 #surexPerformanceSection .perf-stat small{display:block;color:#aabbd4;font-size:10px;font-weight:800;letter-spacing:.5px}
 #surexPerformanceSection .perf-stat strong{display:block;font-size:20px;margin-top:5px;color:#fff;overflow-wrap:anywhere}
 #surexPerformanceSection .perf-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}
 #surexPerformanceSection .perf-field{display:grid;gap:5px;min-width:0}
 #surexPerformanceSection .perf-field label{font-size:12px;color:#b8c9df}
 #surexPerformanceSection input,#surexPerformanceSection select,#surexPerformanceSection textarea{width:100%;min-width:0;padding:11px;border:1px solid #405675;border-radius:9px;background:#071326;color:#fff;font:inherit}
 #surexPerformanceSection .perf-wide{grid-column:1/-1}
 #surexPerformanceSection .perf-bet{background:#0b1727;border:1px solid #354d6c;border-radius:12px;padding:12px;margin:9px 0}
 #surexPerformanceSection .perf-bet-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
 #surexPerformanceSection .perf-bet-title{font-weight:900}
 #surexPerformanceSection .perf-bet-meta{font-size:12px;color:#aabbd4;margin-top:5px;line-height:1.5}
 #surexPerformanceSection .perf-bet-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
 #surexPerformanceSection .perf-bet-actions select{width:auto;max-width:160px;padding:7px}
 #surexPerformanceSection .perf-status{font-size:10px;font-weight:900;padding:5px 8px;border-radius:20px;background:#263a54;white-space:nowrap}
 #surexPerformanceSection .perf-status.won{color:#8ce4b5}.perf-status.lost{color:#ff9e9e}.perf-status.pending{color:#f5d17c}
 @media(max-width:600px){#surexPerformanceSection .perf-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#surexPerformanceSection .perf-form{grid-template-columns:1fr}#surexPerformanceSection .perf-wide{grid-column:auto}#surexPerformanceSection .perf-stat strong{font-size:18px}}
 `;document.head.appendChild(style);
 const section=document.getElementById('surexPerformanceSection'),menu=document.getElementById('siteMenuPerformance');
 if(!section||!menu)return;
 let session=null,records=[];
 const today=()=>new Date().toISOString().slice(0,10);
 function pnl(b){const s=Number(b.stake),o=Number(b.odds);return b.status==='won'?s*(o-1):b.status==='lost'?-s:0}
 function stats(){const settled=records.filter(b=>b.status==='won'||b.status==='lost'),won=records.filter(b=>b.status==='won').length,lost=records.filter(b=>b.status==='lost').length,pending=records.filter(b=>b.status==='pending').length,profit=records.reduce((a,b)=>a+pnl(b),0),staked=records.filter(b=>b.status!=='void').reduce((a,b)=>a+Number(b.stake),0),rate=settled.length?Math.round(won/settled.length*100):0;
 $('perfStats').innerHTML=[['TOTAL BETS',records.length],['WON',won],['LOST',lost],['PENDING',pending],['WIN RATE',rate+'%'],['NET PROFIT / LOSS',money(profit)]].map(x=>'<div class="perf-stat"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join('');
 $('perfSubline').textContent='Total stake recorded: '+money(staked)+' · Profit/loss is calculated from your recorded stake and odds. Void bets return zero profit/loss.';
 }
 function render(){stats();const q=($('perfSearch').value||'').trim().toLowerCase(),filter=$('perfFilter').value;const rows=records.filter(b=>(filter==='all'||b.status===filter)&&(!q||(b.home_team+' '+b.away_team+' '+(b.competition||'')+' '+b.selection).toLowerCase().includes(q)));$('perfList').innerHTML=rows.length?rows.map(b=>'<article class="perf-bet"><div class="perf-bet-top"><div><div class="perf-bet-title">'+esc(b.home_team)+' vs '+esc(b.away_team)+'</div><div class="perf-bet-meta">'+esc(b.competition||'Football')+' · '+esc(b.kickoff_date||'Date not set')+'<br>'+esc(b.market)+' — '+esc(b.selection)+'<br>Odds: '+Number(b.odds).toFixed(2)+' · Stake: '+money(b.stake)+' · P/L: <b style="color:'+(pnl(b)>=0?'#8ce4b5':'#ff9e9e')+'">'+money(pnl(b))+'</b></div></div><span class="perf-status '+b.status+'">'+b.status.toUpperCase()+'</span></div><div class="perf-bet-actions"><label style="font-size:11px;color:#aabbd4">Update result</label><select data-status="'+b.id+'"><option value="pending" '+(b.status==='pending'?'selected':'')+'>Pending</option><option value="won" '+(b.status==='won'?'selected':'')+'>Won</option><option value="lost" '+(b.status==='lost'?'selected':'')+'>Lost</option><option value="void" '+(b.status==='void'?'selected':'')+'>Void</option></select><button class="btn secondary" type="button" data-delete="'+b.id+'">DELETE</button></div>'+(b.notes?'<div class="perf-bet-meta">Note: '+esc(b.notes)+'</div>':'')+'</article>').join(''):'<div class="notice">No bets found. Add your first bet using the form above.</div>'}
 async function load(){if(!session)return;$('perfStatus').textContent='Loading your private bet records…';const {data,error}=await db.from('surex_user_bets').select('id,home_team,away_team,competition,kickoff_date,market,selection,odds,stake,status,notes,created_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(500);if(error){$('perfStatus').textContent='Database setup is not complete yet. Please complete the Supabase setup instructions.';console.error(error);return}records=data||[];$('perfStatus').textContent='Your records are private to your account.';render()}
 async function sync(s){session=s;menu.hidden=!s;if(!s){$('perfStatus').textContent='Please log in to access your personal performance dashboard.';$('perfStats').innerHTML='';$('perfList').innerHTML='';records=[];return}await load()}
 $('perfBetForm').addEventListener('submit',async e=>{e.preventDefault();if(!session){$('perfStatus').textContent='Please log in first.';return}const button=$('perfSaveBet');button.disabled=true;$('perfStatus').textContent='Saving your bet…';const payload={user_id:session.user.id,home_team:$('perfHome').value.trim(),away_team:$('perfAway').value.trim(),competition:$('perfCompetition').value.trim()||null,kickoff_date:$('perfDate').value||null,market:$('perfMarket').value.trim(),selection:$('perfSelection').value.trim(),odds:Number($('perfOdds').value),stake:Number($('perfStake').value),status:'pending',notes:$('perfNotes').value.trim()||null};try{const {error}=await db.from('surex_user_bets').insert(payload);if(error)throw error;e.target.reset();$('perfDate').value=today();$('perfStatus').textContent='Bet saved successfully.';await load()}catch(err){$('perfStatus').textContent=err.message||'Could not save this bet.'}finally{button.disabled=false}});
 $('perfList').addEventListener('change',async e=>{const id=e.target.dataset.status;if(!id)return;const {error}=await db.from('surex_user_bets').update({status:e.target.value,settled_at:e.target.value==='pending'?null:new Date().toISOString()}).eq('id',id).eq('user_id',session.user.id);if(error){$('perfStatus').textContent=error.message;return}await load()});
 $('perfList').addEventListener('click',async e=>{const id=e.target.dataset.delete;if(!id)return;if(!confirm('Delete this bet record?'))return;const {error}=await db.from('surex_user_bets').delete().eq('id',id).eq('user_id',session.user.id);if(error){$('perfStatus').textContent=error.message;return}await load()});
 $('perfSearch').addEventListener('input',render);$('perfFilter').addEventListener('change',render);$('perfRefresh').addEventListener('click',load);
 $('perfDate').value=today();db.auth.getSession().then(({data})=>sync(data.session));db.auth.onAuthStateChange((_event,s)=>{setTimeout(()=>sync(s),0)});
})();
