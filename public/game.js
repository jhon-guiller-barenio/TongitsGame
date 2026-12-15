const $=id=>document.getElementById(id),modal=document.querySelector('dialog')
const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
const paths={help:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M9 9a3 3 0 1 1 4 3q-1 0-1 2 M12 17h.1',stats:'M7 3h10v6a5 5 0 0 1-10 0z M7 5H3q0 7 5 6M17 5h4q0 7-5 6M12 14v6M7 21h10',sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',restart:'M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5',sort:'M3 6h18M3 12h13M3 18h8',hint:'M9 18h6M10 21h4M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7'}
for(const k in paths)$(k).innerHTML=icon(paths[k])+({help:'<span>How to play</span>',sort:'Sort',hint:'Hint'}[k]||'')
$('restart').ariaLabel='Leave room'
let g,selected=[],sorted=false,muted=false,busy=false,timer,ac,epoch=0
let id=sessionStorage.tid
if(!id)id=sessionStorage.tid=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('')
function ding(){
 if(muted||!window.AudioContext)return
 ac??=new AudioContext()
 const o=ac.createOscillator(),v=ac.createGain()
 o.frequency.value=620;v.gain.value=.06;v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.2);o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+.2)
}
$('sound').onclick=()=>{muted=!muted;$('sound').innerHTML=icon(muted?paths.sound.split(' M16')[0]+' M16 9l6 6M16 15l6-6':paths.sound);ding()}
function toast(t){clearTimeout(timer);$('toast').textContent=t;timer=setTimeout(()=>$('toast').textContent='',3500)}
function dialog(title,body,opts={'Close':()=>{}}){
 $('content').innerHTML='<h2>'+title+'</h2>'+body
 for(const [label,fn] of Object.entries(opts)){
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>{modal.close();fn()};$('content').append(b)
 }
 modal.showModal()
}
$('help').onclick=()=>dialog('How to play','<b>Three players</b><p>Create a room and share the code with two friends. The dealer gets 13 cards and starts by discarding. Everyone else gets 12.</p><b>Draw and meld</b><p>Tap the stock, or select cards that complete a meld with the discard and tap the discard. Meld three or four of a kind, or at least three consecutive cards in one suit. Aces are low.</p><b>Sapaw</b><p>Select one card and tap a highlighted meld to extend it. End your turn by discarding one card.</p><b>Winning</b><p>Empty your hand or match every card to win Tongits. Before drawing, you can call a draw if you have an exposed meld and nobody added to yours since your last turn. Other exposed players can fight or fold.</p><p>Lowest unmatched total wins a showdown. Aces count 1, face cards 10. Players without exposed melds sit out unless nobody has one. Challengers win tied draws. When the stock runs out, ties favor the last player to act, then the previous player.</p>')
function leave(){epoch++;sessionStorage.removeItem('room');g=null;selected=[];modal.close();home()}
$('restart').onclick=()=>dialog('Leave room?','Your seat stays reserved. You can rejoin in this tab using code <b>'+g.code+'</b>.',{'Leave room':leave,Cancel:()=>{}})
const sym=c=>'♠♥♣♦'[R.suit(c)],rank=c=>'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')[R.rank(c)],red=c=>R.suit(c)%2?'red':''
function face(c,tag='button',attr=''){
 const corner='<b>'+rank(c)+'<span>'+sym(c)+'</span></b>'
 return '<'+tag+' class="card '+red(c)+(selected.includes(c)?' chosen':'')+'" '+attr+' aria-label="'+rank(c)+sym(c)+'">'+corner+'<strong>'+sym(c)+'</strong>'+corner+'</'+tag+'>'
}
function home(){
 document.body.className='home'
 $('lobby').innerHTML='<div class=hero>'+[9,23,11,51,0].map((c,i)=>face(c,'div','style="--j:'+(i-2)+'"')).join('')+'</div><h2>Tongits <em>Club</em></h2><p>Classic Filipino card game · 3 players</p><label>Display name<input id=name maxlength=14 placeholder="Enter your name" autocomplete=nickname></label><button class=primary id=create>Create private room</button><div class=split><input id=code maxlength=6 placeholder="Room code" aria-label="Room code"><button id=join>Join room</button></div><button id=practice>Practice with bots</button>'
 $('name').value=localStorage.playerName||''
 for(const type of ['create','join','practice'])$(type).onclick=()=>{
  const name=$('name').value.trim()||(type==='practice'?'Player':'')
  if(!name)return $('name').focus()
  localStorage.playerName=name;send(type,{name,code:$('code').value.trim().toUpperCase()})
 }
 $('code').onkeydown=e=>{if(e.key==='Enter')$('join').click()}
}
async function send(type,extra={}){
 if(busy){if(type!=='poll')toast('Syncing table. Please try again.');return}
 busy=true;const start=epoch
 try{
  const res=await fetch('/api/game',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,id,version:g?.version,round:g?.round,code:g?.code||sessionStorage.room,...extra}),signal:AbortSignal.timeout(9000)})
  const data=await res.json()
  if(start!==epoch)return
  if(data.error){
   if(type==='poll'&&/expired|unavailable\.$/.test(data.error)&&!data.error.includes('storage'))leave()
   return toast(data.error)
  }
  if(g?.version===data.version&&data.code===g.code)return
  sessionStorage.room=data.code;g=data;selected=[]
  if(g.turn===g.me||g.phase==='end')ding()
  render()
 }catch(e){toast('Could not sync. Check the server and your connection.')}finally{busy=false}
}
function person(i){
 const p=g.players[i],self=i===g.me
 return '<div class="person '+(g.turn===i?'active':'')+'"><img class=portrait src="avatar'+i+'.svg" alt=""><div>'+(self?'You':p.name)+'<small>'+(self?R.best(g.hand).score+' points':p.count+' cards')+'</small></div></div>'
}
function score(){
 return g.players.map((p,i)=>'<div class=row><b>'+p.name+(i===g.me?' (you)':'')+'</b><span>'+(g.result?g.result.scores[i]+' pts · ':'')+p.wins+' wins</span></div>').join('')
}
$('stats').onclick=()=>dialog('Scoreboard',score()+'<p>Room '+g.code+'</p>')
function render(){
 document.body.className=g.phase==='wait'?'home':''
 if(g.phase==='wait'){
  $('lobby').innerHTML='<h2>Private room</h2><p>Share this code with two friends</p><div class=roomcode>'+g.code+'</div><button id=copy>Copy room code</button>'+[0,1,2].map(i=>'<div class=row>'+(g.players[i]?.name||'Waiting for player…')+'<small>'+(i===g.me?'You':g.players[i]?'Ready':'Open')+'</small></div>').join('')+'<p>Play starts when all three seats are filled.</p><button id=exit>Leave room</button>'
  $('exit').onclick=leave;$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(g.code);toast('Room code copied')}catch{toast('Room code: '+g.code)}}
  return
 }
 $('lobby').innerHTML=''
 const {me,players,phase,turn,hand,discard,stock,melds}=g
 const mine=me===turn,draw=mine&&phase==='draw',play=mine&&phase==='play',one=selected.length===1
 const others=[(me+1)%3,(me+2)%3]
 $('round').textContent='Round '+g.round
 $('bots').innerHTML=others.map(i=>'<div class=seat>'+person(i)+'<div class=fan>'+Array.from({length:players[i].count},(_,n)=>'<div class=back style="--i:'+(n-(players[i].count-1)/2)+'"></div>').join('')+'</div></div>').join('')
 $('me').innerHTML=person(me)
 $('piles').innerHTML='<div><button aria-label="Draw from stock" class=back id=stock></button>Stock · '+stock+'</div><div>'+(discard==null?'<button disabled style="border:2px dashed #ffffff60;background:none" id=take></button>':face(discard,'button','id=take'))+'Discard</div>'
 $('stock').disabled=!draw;$('stock').onclick=()=>send('stock')
 $('take').disabled=!draw||discard==null
 $('take').onclick=()=>{
  if(R.valid([...selected,discard]))return send('take',{cards:selected})
  const sets=R.combos([...hand,discard]).filter(a=>a.includes(discard))
  if(!sets.length)return toast('No matching meld. Draw from the stock.')
  selected=sets[0].filter(c=>c!==discard);render();toast('Tap the discard again to take it with these cards.')
 }
 document.querySelectorAll('.melds').forEach(el=>el.remove())
 let canLay=false
 for(const [n,i] of [...others,me].entries()){
  const box=document.createElement('div');box.className='melds '+['','right','mine'][n]
  melds.forEach(({owner,cards},target)=>{
   if(owner!==i)return
   const b=document.createElement('button')
   b.innerHTML=cards.slice().sort((a,b)=>a-b).map(c=>'<span class="'+red(c)+'">'+rank(c)+sym(c)+'</span>').join('')
   b.disabled=!(play&&one&&R.valid([...cards,...selected]))
   if(!b.disabled)canLay=true
   b.onclick=()=>send('lay',{cards:selected,target});box.append(b)
  })
  document.querySelector('main').append(box)
 }
 $('message').innerHTML=phase==='end'?'Round over':phase==='vote'?'Draw called by '+players[turn].name:!mine?players[turn].name+'’s turn': '<b>Your turn</b> '+(draw?'Draw a card':canLay?'Tap a meld to add your card':one?'Discard selected card':R.valid(selected)?'Lay down your meld':'Meld or discard a card')
 const order=hand.slice().sort((a,b)=>sorted?R.rank(a)-R.rank(b)||a-b:a-b)
 $('hand').style.setProperty('--gap',Math.max(1,order.length-1))
 $('hand').innerHTML=order.map(c=>face(c,'button','data-c="'+c+'" aria-pressed="'+selected.includes(c)+'"')).join('')
 for(const b of $('hand').children)b.onclick=()=>{
  const c=Number(b.dataset.c);selected=selected.includes(c)?selected.filter(x=>x!==c):[...selected,c];render()
 }
 $('hint').disabled=!draw&&!play
 $('actions').innerHTML=''
 function act(label,enabled,fn,primary=false){
  const b=document.createElement('button');b.textContent=label;b.disabled=!enabled;b.onclick=fn;if(primary)b.className='primary';$('actions').append(b)
 }
 if(phase==='end'){
  const {reason,win}=g.result
  const show=()=>dialog((win===me?'You win':players[win].name+' wins')+'!', '<p>'+reason+'</p>'+score(),g.ready[me]?{'View table':()=>{}}:{'Next round':()=>send('ready'),'View table':()=>{}})
  act('Results',true,show);act(g.ready[me]?'Waiting…':'Next round',!g.ready[me],()=>send('ready'),true)
  if(!g.ready[me]&&!modal.open)show()
 }else if(phase==='vote'){
  if(g.votes[me]==='pending'){act('Fold',true,()=>send('fold'));act('Fight',true,()=>send('fight'),true)}
  else $('actions').textContent='Waiting for responses…'
 }else{
  act('Call draw',g.call,()=>dialog('Call a draw?','End the round and compare unmatched points with challengers?',{'Call draw':()=>send('call'),Cancel:()=>{}}))
  act('Meld',play&&R.valid(selected),()=>send('meld',{cards:selected}))
  act('Sapaw',canLay,()=>{const b=document.querySelectorAll('.melds button:enabled');if(b.length===1)b[0].click();else toast('Tap the meld you want to extend.')})
  act(draw?'Draw':'Discard',draw||play&&one,()=>draw?send('stock'):send('discard',{cards:selected}),true)
 }
}
$('sort').onclick=()=>{sorted=!sorted;render();toast(sorted?'Sorted by rank':'Sorted by suit')}
$('hint').onclick=()=>{
 const h=R.hint(g.hand,g.melds,g.discard,g.phase)
 selected=h.cards||[];render();toast({stock:'Draw from the stock.',take:'Tap the discard to complete a meld.',meld:'Tap Meld to play these cards.',lay:'Tap Sapaw to extend a meld.',discard:'Discard this card.'}[h.type])
}
home()
if(sessionStorage.room)send('poll')
setInterval(()=>{if(g&&!g.players.some(p=>p.bot)&&!document.hidden)send('poll')},1900)
