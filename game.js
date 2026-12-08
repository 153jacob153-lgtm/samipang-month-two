const {lessons,voice,instructions}=await (await fetch('lessons.json?v=voice-dec8')).json()
const app=document.querySelector('#app')
const names=['도','레','미','파','솔','라','시','높은 도']
const pitches=[60,62,64,65,67,69,71,72], leftPitches=[53,55,57,59,60,62,64,65]
const ord=['첫째','둘째','셋째','넷째','다섯째']
const up=[60,62,64,65,67],down=[...up].reverse()
const key=(prompt,answer,extra={})=>({type:'keys',prompt,answer,...extra})
const pick=(prompt,options,answer,extra={})=>({type:'choice',prompt,options,answer:[answer],...extra})
const staff=(prompt,pos,space=false)=>({type:'staff',prompt,answer:[pos],space})
const rhythm=(phrase=false)=>({type:'rhythm',phrase,prompt:phrase?'악보를 보고 한 박, 한 박, 두 박으로 연주해 봐!':'도를 두 박 동안 누르고, 셋에 떼었다가 다시 눌러 봐!',answer:phrase?[60,62,64]:[60,60]})
const finger=(which)=>pick('오른손 엄지를 도에 놓자. 미를 누를 손가락은 몇 번일까?', ['1번','2번','3번'],which,{voice:'이 오른손 자리에서 미 건반을 누를 번호를 찾아 줘.',cue:64})
const numberCard=(num,pitch)=>key('왼손 엄지를 가온도에 놓고 카드에 적힌 손가락으로 눌러 봐.',[pitch],{left:true,card:'왼손 '+num+'번'})
const read=pos=>key('이 음표를 건반으로 연주해 봐!',[60+pos*2],{score:[pos-2],reference:true})
const identify=pos=>pick('음표 머리가 어디에 있을까? 아래에서부터 세어 봐.', ['둘째 줄','둘째 칸','셋째 줄','셋째 칸'],pos===4?'셋째 줄':'셋째 칸',{score:[pos]})
const pair=(first,second)=>[key('파 건반을 찾아 눌러 줘.',[first]),key('도 건반을 찾아 눌러 줘.',[second])]
const tasks={
13:[[key('검은건반 세 개 묶음 왼쪽의 파를 찾아봐.',[65])],[key('파에서 오른쪽 이웃 솔로 가 보자.',[65,67])],[key('도에서 솔까지 한 칸씩 올라가 봐!',up)]],
14:[[key('도에서 솔까지 올라가 보자.',up)],[key('솔에서 파, 미로 내려와 봐.',down.slice(0,3))],[key('솔에서 시작해 도까지 내려와 봐!',down,{startG:true})]],
15:[[key('오른손 엄지로 도, 검지로 레를 차례로 눌러 봐.',[60,62])],[finger('3번'),key('같은 자리에서 중지로 미를 눌러 봐.',[64])],[finger('3번'),key('그 손가락으로 방금 들은 음을 쳐 봐.',[64],{cue:64})]],
16:[[staff('맨 아래 첫째 줄을 짚어 봐.',0)],[staff('첫째 줄과 둘째 줄 사이, 첫째 칸을 짚어 봐.',1,true)],[staff('아래에서 둘째 줄을 짚어 봐.',2),staff('이번엔 아래에서 둘째 칸을 짚어 봐.',3,true)]],
17:[[key('도 건반에서 한 박 소리를 내 보자.',[60])],[rhythm()],[rhythm()]],
18:[[pick('왼손 엄지손가락은 몇 번일까?',['1번','2번','5번'],'1번')],[numberCard(2,59),numberCard(5,53)],[numberCard(2,59),numberCard(5,53)]],
19:[[key('솔에서 도까지 한 칸씩 내려오자.',down)],[key('삼이의 세 음을 듣고 따라 쳐 봐.',down.slice(0,3),{echo:true})],[key('다섯 음을 다 듣고, 같은 순서로 연주해 봐!',down,{echo:true})]],
20:[[key('검은건반 두 개 묶음 왼쪽의 도를 찾아봐.',[60])],[key('검은건반 세 개 묶음 왼쪽의 파를 찾아봐.',[65])],pair(65,60)],
21:[[staff('맨 아래에서 두 번째 줄을 찾아봐.',2)],[{...staff('높은음자리표의 동그란 고리가 감싼 줄을 짚어 봐.',2),clef:true}],[{...staff('새 악보야. 솔이 놓이는 줄을 짚어 봐!',2),clef:true}]],
22:[[staff('둘째 줄을 짚어 봐.',2)],[identify(4)],[identify(5),identify(4)]],
23:[[key('검은건반 두 개 묶음 왼쪽의 가온도를 찾아봐.',[60])],[read(0),read(1),read(2)],[read(2),read(0),read(1)]],
24:[[...pair(65,60)],[rhythm(true)],[...pair(65,60),rhythm(true)]]
}
let lesson=13,phase=0,step=0,index=0,scene=0,playing=false,heard=false,locked=false,clock=0,holdStart=null
let ctx, speech, timers=[],releases=new Set(),timing=false
const beat=800
const $=s=>app.querySelector(s)
function later(fn,ms){const at=scene;timers.push(setTimeout(()=>{if(at===scene)fn()},ms))}
let stopSpeech, narrationRun=0
function quiet(){
 narrationRun++
 stopSpeech?.()
 stopSpeech=null
 speech=null
}
function clear(){scene++;timers.forEach(clearTimeout);timers=[];quiet();releases.forEach(fn=>fn());releases.clear();playing=false;heard=false;locked=false;timing=false;holdStart=null}
function audio(){ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}
function tone(midi,duration=.36,volume=.14){
 audio();const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
 osc.type='triangle';osc.frequency.value=440*Math.pow(2,(midi-69)/12)
 osc.connect(gain).connect(ctx.destination);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.012);gain.gain.exponentialRampToValueAtTime(volume*.48,t+.17);osc.start()
 let done=false
 function stop(){if(done)return;done=true;const now=ctx.currentTime;gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(.0001,now,.025);osc.stop(now+.16);releases.delete(stop)}
 releases.add(stop);if(duration)setTimeout(stop,duration*1000);return stop
}
async function narrate(lines){
 quiet()
 const run=narrationRun
 for(const line of lines){
  const clip=new Audio(voice[line].src)
  speech=clip
  const ended=await new Promise(resolve=>{
   const settle=ok=>{clip.onended=null;clip.onerror=null;resolve(ok)}
   stopSpeech=()=>{clip.pause();settle(false)}
   clip.onended=()=>setTimeout(()=>settle(true),160)
   clip.onerror=()=>settle(false)
   clip.play().catch(()=>settle(false))
  })
  if(run!==narrationRun)return false
  stopSpeech=null
  speech=null
  if(!ended)return false
 }
 return true
}
async function gameSpeech(lines,after){
 const at=scene
 const board=$('.board')
 board.inert=true
 const ok=await narrate(lines)
 if(scene!==at)return
 board.inert=false
 if(!ok)message('안내를 들으려면 다시 설명 듣기를 눌러 줘.')
 after?.()
}
const task=()=>tasks[lesson][phase][step]
function completed(){try{return JSON.parse(localStorage.getItem('samipang-month2-v1')||'[]')}catch{return []}}
function menu(){
 clear();app.style.removeProperty('--room')
 app.innerHTML='<section class="menu"><img src="assets/logo.png" alt="153셀라음악학원" style="width:58px"><h1>삼이팡 음악 놀이터</h1><p>두 번째 달 · 함께 놀 차시를 골라 봐!</p><div class="cards"></div></section>'
 for(const [id,d] of Object.entries(lessons)){const b=document.createElement('button');b.dataset.lesson=id;b.innerHTML='<small>'+id+'차시 '+(completed().includes(+id)?'✓ 마쳤어요':'')+'</small><b>'+d.title+'</b>';b.onclick=()=>movie(+id);$('.cards').append(b)}
 const at=scene
 const playMenu=()=>narrate(['함께 놀 차시를 골라 봐!'])
 playMenu().then(ok=>{
  if(!ok&&at===scene){const b=document.createElement('button');b.textContent='▶ 안내 듣기';b.onclick=playMenu;$('.menu p').append(' ',b)}
 })
}
function frame(){return '<header><button id="home">차시 목록</button><strong>'+lesson+'차시 · '+lessons[lesson].title+'</strong></header>'}
function home(){ $('#home').onclick=menu }
function movie(n){
 clear();audio();lesson=n;phase=0;step=0;app.style.setProperty('--room','url(assets/'+lessons[n].room+'.webp)')
 app.innerHTML=frame()+'<section class="movie"><video controls playsinline preload="auto" src="films/'+n+'.mp4"></video><button id="begin">교육 게임 시작</button></section>';home()
 const v=$('video');v.onended=draw;v.play().catch(()=>{});$('#begin').onclick=draw
}
function staffSvg(t,guide){
 const interactive=t.type==='staff', positions=t.score||[], y=p=>105-p*8
 const x0=phase===2?48:34
 let s='<svg class="staff" viewBox="0 0 360 147" aria-label="오선 악보">'
 for(let i=0;i<5;i++)s+='<path d="M'+x0+' '+y(i*2)+' H336" stroke="#695645" stroke-width="2"/>'
 if(t.clef||t.reference||t.phrase)s+='<text x="'+(x0+5)+'" y="'+y(2)+'" font-size="64">&#xE050;</text>'
 positions.forEach((p,i)=>{const x=positions.length===1?205:115+i*72,cy=y(p),half=t.phrase&&i===2
 if(p<=-2)s+='<path d="M'+(x-16)+' '+y(-2)+' h32" stroke="#42352d" stroke-width="2"/>'
 s+='<ellipse cx="'+x+'" cy="'+cy+'" rx="9" ry="6" transform="rotate(-18 '+x+' '+cy+')" fill="'+(half?'#fff8e9':'#42352d')+'" stroke="#42352d" stroke-width="2"/><path d="M'+(x+(p>=4?-8:8))+' '+cy+' v'+(p>=4?49:-49)+'" stroke="#42352d" stroke-width="2.5"/>'
 })
 if(interactive){for(let p=t.space?1:0;p<=8;p+=2){const name=ord[Math.floor(p/2)]+(t.space?' 칸':' 줄');s+='<rect role="button" tabindex="0" aria-label="'+name+'" data-pos="'+p+'" x="'+(x0+5)+'" y="'+(y(p)-8)+'" width="'+(332-x0)+'" height="16" rx="3" fill="'+(guide&&p===t.answer[0]?'#f1bc4a66':'transparent')+'"/>'}}
 return s+'</svg>'
}
function keyHtml(t,guide){const notes=t.left?leftPitches:pitches,black=t.left?[1,2,3,5,6]:[1,2,4,5,6]
 return '<div class="keys">'+notes.map((p,i)=>{const label=t.left?['파','솔','라','시','가온도','레','미','파'][i]:names[i];return '<button class="white'+(guide&&!t.echo&&p===t.answer[index]?' lit':'')+'" data-key="'+p+'" aria-label="'+(i+1)+'번째 흰건반">'+(guide?label:t.left&&p===60||t.reference&&p===60?'가온도':t.startG&&p===67?'솔':'')+'</button>'}).join('')+black.map(i=>'<button class="black" data-key="'+(notes[i-1]+1)+'" aria-label="검은건반 '+i+'" style="left:'+i*12.5+'%"></button>').join('')+'</div>'
}
function draw(){
 clear();index=0;const t=task(),guide=phase<2
 const line=instructions[lesson][phase][step]
 const role=voice[line].role
 app.innerHTML=frame()+'<section class="speech"><img src="assets/'+role+'.webp" alt=""><div class="bubble"><small>'+['지난 시간 복습','함께 해 보자','이제 혼자 해 보자'][phase]+'</small>'+line+'</div></section><section class="board"><div class="visual"></div><div class="tools"></div><div class="input"></div><p class="msg" aria-live="polite"></p></section>';home()
 if(t.score||t.type==='staff'||t.phrase)$('.visual').innerHTML=staffSvg(t.phrase?{...t,score:[-2,-1,0]}:t,guide)
 if(t.card)$('.visual').innerHTML='<strong>'+t.card+'</strong>'
 if(t.type==='rhythm'&&!t.phrase)$('.visual').innerHTML='<strong>𝅗𝅥　𝅗𝅥</strong>'
 if(t.type==='keys'||t.type==='rhythm'){$('.input').style.width='100%';$('.input').innerHTML=keyHtml(t,guide);bindKeys(t)}
 if(t.type==='choice'){$('.input').innerHTML='<div class="choices">'+t.options.map(v=>'<button data-choice="'+v+'" class="'+(guide&&v===t.answer[0]?'lit':'')+'">'+v+'</button>').join('')+'</div>';app.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>answer(b.dataset.choice))}
 app.querySelectorAll('[data-pos]').forEach(b=>{b.onclick=()=>answer(+b.dataset.pos);b.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();answer(+b.dataset.pos)}}})
 function tool(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('.tools').append(b);return b}
 if(t.echo){tool('▶ 소리 듣기',echo);disableKeys(true)}
 if(t.type==='rhythm'){tool('▶ 준비 박 듣고 시작',startBeat);disableKeys(true)}
 if(t.cue){tool('♪ 음 다시 듣기',()=>{quiet();tone(t.cue)})}
 const cue=()=>{if(t.cue&&!locked)tone(t.cue)}
 tool('다시 설명 듣기',()=>{if(!playing&&!timing&&!locked)gameSpeech([line],cue)})
 const intro=['지난 시간에 배운 걸 떠올려 보자.','이번에는 함께 해 보자.','이제 혼자 해 보자.'][phase]
 gameSpeech(step===0?[intro,line]:[line],cue)
}
function bindKeys(t){
 app.querySelectorAll('[data-key]').forEach(b=>{
 const p=+b.dataset.key
 if(t.type!=='rhythm'){b.onclick=()=>{if(locked||playing||t.echo&&!heard)return;tone(p);answer(p)};return}
 let release
 function press(){if(release&&!releases.has(release))release=null;if(locked||!timing||release)return;release=tone(p,0);rhythmDown(p);if(!timing){release();release=null}}
 function lift(){if(!release)return;release();release=null;rhythmUp()}
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press()};b.onpointerup=lift;b.onpointercancel=()=>{if(timing)failRhythm();lift()}
 b.onkeydown=e=>{if(!e.repeat&&[' ','Enter'].includes(e.key)){e.preventDefault();press()}};b.onkeyup=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();lift()}}
 })
}
function disableKeys(v){app.querySelectorAll('[data-key]').forEach(b=>b.disabled=v)}
function message(s){$('.msg').textContent=s}
async function echo(){if(playing||locked)return;index=0;playing=true;heard=false;disableKeys(true);const at=scene;await gameSpeech(['귀를 기울여 봐.']);if(at!==scene)return;const seq=task().answer
 seq.forEach((p,i)=>later(()=>{tone(p);if(phase<2){app.querySelectorAll('.white').forEach(b=>b.classList.toggle('lit',+b.dataset.key===p))}},i*600))
 message('귀를 기울여 봐.');later(()=>{app.querySelectorAll('.lit').forEach(b=>b.classList.remove('lit'));message('이제 네 차례야!');gameSpeech(['이제 네 차례야!'],()=>{playing=false;heard=true;disableKeys(false)})},seq.length*600)
}
function answer(value){
 if(locked)return;const t=task();if(value!==t.answer[index]){index=0;const retry=t.echo?'소리 듣기 버튼을 다시 누르고, 다 들으면 연주해 봐.':'다시 한번 생각하고 처음부터 해 보자.';message(retry);if(t.echo){heard=false;disableKeys(true)}else if(phase<2)guideKey();gameSpeech([retry]);return}
 index++;if(index===t.answer.length){win();return}if(phase<2)guideKey();message(index+'번째 소리까지 이었어!')
}
function guideKey(){app.querySelectorAll('.white').forEach(b=>b.classList.toggle('lit',+b.dataset.key===task().answer[index]))}
function win(){locked=true;timing=false;message('잘했어!');gameSpeech(['그래, 잘했어!'],()=>{step++;if(step===tasks[lesson][phase].length){step=0;phase++}if(phase===3)finish();else draw()})}
function startBeat(){if(timing||locked)return;quiet();index=0;holdStart=null;timing=true;disableKeys(false);clock=performance.now()+beat*2;message('준비 · 하나')
 for(let i=-2;i<=4;i++)later(()=>{if(!timing)return;tone(i===0?90:83,.065,.09);message(i<0?'준비 · '+(i===-2?'하나':'둘'):'박 · '+(i%4+1))},(i+2)*beat)
 later(()=>{if(timing&&!locked)failRhythm()},7*beat)
}
function failRhythm(){if(!timing)return;releases.forEach(stop=>stop());timers.forEach(clearTimeout);timers=[];timing=false;holdStart=null;index=0;disableKeys(true);const retry='준비 박 듣고 시작 버튼을 다시 눌러 봐. 준비 소리 두 번 뒤에 시작해.';message(retry);gameSpeech([retry])}
function rhythmDown(p){
 const t=task(),onsets=t.phrase?[0,1,2]:[0,2],now=performance.now()
 if(holdStart!==null||p!==t.answer[index]||Math.abs((now-clock)/beat-onsets[index])>.40){failRhythm();return}
 holdStart=now
}
function rhythmUp(){
 if(!timing||holdStart===null)return
 const beats=(performance.now()-holdStart)/beat,target=task().phrase&&index<2?1:2;holdStart=null
 if(beats<target-.48||beats>target+.42){failRhythm();return}
 if(++index===task().answer.length)win()
}
function finish(){clear();let ids=completed();if(!ids.includes(lesson))ids.push(lesson);try{localStorage.setItem('samipang-month2-v1',JSON.stringify(ids))}catch{}
 app.innerHTML=frame()+'<section class="menu finish"><img src="assets/sami.webp" alt="삼이"><h1>'+ (lesson===24?'두 번째 달 연주를 마쳤어!':'혼자서 해냈어!')+'</h1><p>'+lesson+'차시 · '+lessons[lesson].title+'</p><button class="primary" id="next">'+(lesson===24?'차시 목록으로':'다음 차시로 가자!')+'</button></section>';home();const next=$('#next');next.disabled=true
 narrate(['친구야, 오늘도 정말 잘했어!',lesson===24?'두 번째 달 연주를 마쳤어! 아래 버튼을 누르면 차시 목록으로 돌아가.':'다음 차시로 가자! 아래 버튼을 눌러 봐.']).then(()=>{next.disabled=false});next.onclick=()=>lesson===24?menu():movie(lesson+1)
}
menu()
