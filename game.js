import {course,counts,stations,practiceRound} from './workshop.js?v=l13-short1'
import {preparePiano,pianoSource,pitchName} from './piano.js'
const {lessons,voice,instructions,workshopLines}=await (await fetch('lessons.json?v=lesson14b')).json()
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
let stopSpeech, fadeLastNote, narrationRun=0
function quiet(){
 narrationRun++
 stopSpeech?.()
 stopSpeech=null
 speech=null
}
function clear(){const video=$('video');if(video){video.onended=null;video.pause()}fadeLastNote?.();scene++;timers.forEach(clearTimeout);timers=[];quiet();releases.forEach(fn=>fn());releases.clear();playing=false;heard=false;locked=false;timing=false;holdStart=null}
function audio(){ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume().catch(()=>{});preparePiano(ctx).catch(()=>{})}
function tone(midi,duration=.36,volume=.14,linger=false,metronome=false){
 audio()
 if(!metronome)fadeLastNote?.()
 const sample=pianoSource(ctx,midi),source=sample||ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
 if(!sample){source.type='triangle';source.frequency.value=440*2**((midi-69)/12)}
 source.connect(gain).connect(ctx.destination)
 gain.gain.value=sample?Math.min(1,volume*5):volume
 source.start()
 let done=false
 function stop(){
  if(done)return
  done=true
  const releaseAt=linger?Math.max(t+.48,ctx.currentTime):ctx.currentTime
  gain.gain.setTargetAtTime(.0001,releaseAt,linger ? .16 : .045)
  source.stop(releaseAt+(linger ? .72 : .23));releases.delete(stop)
 }
 function fade(){
  const now=ctx.currentTime
  done=true;gain.gain.cancelScheduledValues(now)
  gain.gain.setTargetAtTime(.0001,now,.007)
  source.stop(now+.035);releases.delete(stop)
 }
 if(!metronome)fadeLastNote=fade
 source.onended=()=>{
  if(fadeLastNote===fade)fadeLastNote=null
  source.disconnect();gain.disconnect();releases.delete(stop)
 }
 releases.add(stop);if(duration)setTimeout(stop,duration*1000);return stop
}
async function narrate(lines,caption){
 quiet()
 const run=narrationRun
 for(const line of lines){
  const clip=new Audio(voice[line].src+'?v=voice-audit1')
  clip.preload='auto'
  const subtitle=$('.turn-line,.direction')
  if(subtitle)subtitle.textContent=caption??line
  const portrait=$('.speech img')
  if(portrait){portrait.src='assets/'+voice[line].role+'.webp';portrait.alt=({ilo:'일오',sami:'삼이',sella:'셀라'})[voice[line].role]}
  if(lesson===13&&line===lessons[13].recap){
   const sync=()=>{for(const [note,start,end] of [[65,3.07,3.59],[67,3.78,4.48]]){
    const key=$('[data-key="'+note+'"]')
    if(key){const lit=clip.currentTime>=start&&clip.currentTime<end;key.classList.toggle('recap-glow',lit);if(lit)key.textContent=pitchName(note)}
   }}
   const followVoice=()=>{if(speech!==clip||clip.paused||clip.ended)return;sync();requestAnimationFrame(followVoice)}
   clip.addEventListener('playing',followVoice,{once:true})
   clip.addEventListener('timeupdate',sync)
   clip.addEventListener('ended',()=>app.querySelectorAll('.recap-glow').forEach(key=>key.classList.remove('recap-glow')))
  }
  speech=clip
  const ended=await new Promise(resolve=>{
   const settle=ok=>{clip.onended=null;clip.onerror=null;resolve(ok)}
   clip.onended=()=>setTimeout(()=>settle(true),160)
   clip.onerror=()=>settle(false)
   const lead=setTimeout(()=>{if(run===narrationRun)clip.play().catch(()=>settle(false))},220)
   stopSpeech=()=>{clearTimeout(lead);clip.pause();settle(false)}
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
 board.inert=true;board.dataset.listening='true'
 const status=$('.turn-status')
 if(status)status.textContent=lesson<=14?'':'먼저 들어 봐'
 const ok=await narrate(lines)
 if(scene!==at)return
 board.inert=false;delete board.dataset.listening
 if(status)status.textContent='이제 네 차례야!'
 if(!locked)updatePrompt()
 if(!ok)message('안내를 들으려면 다시 설명 듣기를 눌러 줘.')
 after?.()
}
const task=()=>tasks[lesson][phase][step]
function completed(){try{return JSON.parse(localStorage.getItem('samipang-month2-v1')||'[]')}catch{return []}}
function menu(){
 clear();app.style.removeProperty('--room')
 app.innerHTML='<div class="academy-wall" role="img" aria-label="가운데 간판에 153셀라음악학원, 오른쪽 액자에 셀라 핑크 원형 로고"><span class="academy-sign"><img src="assets/academy-ink.svg" alt=""><b>153셀라음악학원</b></span><span class="academy-round"><img src="assets/153sella-coral-20261108.jpg" alt=""></span></div><section class="menu"><h1>삼이팡 음악 놀이터</h1><p>두 번째 달 · 함께 놀 차시를 골라 봐!</p><div class="cards"></div></section>'
 for(const [id,d] of Object.entries(lessons)){const b=document.createElement('button');b.dataset.lesson=id;b.innerHTML='<small>'+id+'차시 '+(completed().includes(+id)?'✓ 마쳤어요':'')+'</small><b>'+d.title+'</b>';b.onclick=()=>movie(+id);const card=document.createElement('div');
  card.className='lesson-card';
  const preview=document.createElement('a');
  preview.href='preview.html#'+id;
  preview.target='_blank';preview.rel='noopener';
  preview.textContent='단계 이미지 보기';
  preview.setAttribute('aria-label',id+'차시 단계 이미지 보기');
  card.append(b,preview);$('.cards').append(card)}
 const at=scene
 const playMenu=()=>narrate(['함께 놀 차시를 골라 봐!'])
 playMenu().then(ok=>{
  if(!ok&&at===scene){const b=document.createElement('button');b.textContent='▶ 안내 듣기';b.onclick=playMenu;$('.menu p').append(' ',b)}
 })
}
function frame(){return '<header><button id="home">차시 목록</button><strong>'+lesson+'차시 · '+lessons[lesson].title+'</strong></header>'}
function home(){ $('#home').onclick=menu }
function movie(n){
 clear();audio();lesson=n;station=0;round=0;studioDone=false;phase=0;step=0;app.style.setProperty('--room','url(assets/'+lessons[n].room+'.webp)')
 app.innerHTML=frame()+'<section class="movie"><video controls playsinline preload="auto" src="films/'+n+'.mp4?v='+(n===14?'lesson14b':'voice-audit1')+'"></video><button id="begin">교육 게임 시작</button></section>';home()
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
function faSolTurn(){return lesson===13&&phase===1}
function turnLine(){return faSolTurn()&&index===0?'파를 먼저 눌러 봐!':instructions[lesson][phase][step]}
function updatePrompt(){
 const span=$('.turn-line')
 if(span)span.textContent=lesson===14&&phase<2?pitchName(task().answer[index])+' 건반을 눌러 봐!':turnLine()
}
function draw(){
 clear();index=0;const t=task(),guide=phase<2
 const line=turnLine()
 const role=voice[line].role
 app.innerHTML=frame()+'<section class="speech"><img src="assets/'+role+'.webp" alt=""><div class="bubble"><small>'+['지난 시간 복습','함께 해 보자','이제 혼자 해 보자'][phase]+'</small><span class="turn-line"></span><small class="turn-status" aria-live="polite"></small></div></section><section class="board"><div class="visual"></div><div class="tools"></div><div class="input"></div><p class="msg" aria-live="polite"></p></section>';home()
 updatePrompt();if(t.score||t.type==='staff'||t.phrase)$('.visual').innerHTML=staffSvg(t.phrase?{...t,score:[-2,-1,0]}:t,guide)
 if(t.card)$('.visual').innerHTML=(guide?handArt('left'):'')+'<strong>'+t.card+'</strong>'
 if(t.type==='rhythm'&&!t.phrase)$('.visual').innerHTML='<strong>𝅗𝅥　𝅗𝅥</strong>'
 if(t.type==='keys'||t.type==='rhythm'){$('.input').style.width='100%';$('.input').innerHTML=keyHtml(t,guide);bindKeys(t)}
 if(t.type==='choice'){$('.input').innerHTML='<div class="choices">'+t.options.map(v=>'<button data-choice="'+v+'" class="'+(guide&&v===t.answer[0]?'lit':'')+'">'+v+'</button>').join('')+'</div>';app.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>answer(b.dataset.choice))}
 app.querySelectorAll('[data-pos]').forEach(b=>{b.onclick=()=>answer(+b.dataset.pos);b.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();answer(+b.dataset.pos)}}})
 function tool(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('.tools').append(b);return b}
 if(t.echo){tool('▶ 소리 듣기',echo).classList.add('action-cue');disableKeys(true)}
 if(t.type==='rhythm'){tool('▶ 준비 박 듣고 시작',startBeat).classList.add('action-cue');disableKeys(true)}
 if(t.cue){tool('♪ 음 다시 듣기',()=>{quiet();tone(t.cue)})}
 const cue=()=>{if(t.cue&&!locked)tone(t.cue)}
 tool('다시 설명 듣기',()=>{if(!playing&&!timing&&!locked)gameSpeech([turnLine()],cue)})
 const intro=['지난 시간에 배운 걸 떠올려 보자.','이번에는 함께 해 보자.','이제 혼자 해 보자.'][phase]
 gameSpeech(lesson===13&&phase===2?[lessons[13].recap,line]:step===0&&!(lesson===14&&phase===1)?[intro,line] :[line],cue)
}
function bindKeys(t){
 app.querySelectorAll('[data-key]').forEach(b=>{
 const p=+b.dataset.key
 if(t.type!=='rhythm'){
  touchKey(b,()=>{if(locked||playing||t.echo&&!heard)return false;showKey(b);return true},()=>answer(p))
  return
 }
 let release
 function press(){if(release&&!releases.has(release))release=null;if(locked||!timing||release)return;showKey(b);release=tone(p,0,.14,true);rhythmDown(p);if(!timing){release();release=null}}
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
 if(locked)return;const t=task();if(t.type==='staff')markStaff(value);if(t.type==='choice')$('.visual').dataset.picked=value;if(value!==t.answer[index]){if(faSolTurn()){guideKey();message(index===0?'파를 먼저 찾아보자.':'파 바로 오른쪽의 솔을 찾아보자.');gameSpeech([turnLine()]);return}index=0;const retry=t.echo?'소리 듣기 버튼을 다시 누르고, 다 들으면 연주해 봐.':'다시 한번 생각하고 처음부터 해 보자.';message(retry);if(t.echo){heard=false;disableKeys(true)}else if(phase<2)guideKey();gameSpeech([retry]);return}
 index++;if(index===t.answer.length){win();return}if(phase<2){guideKey();if(lesson===14)updatePrompt()}if(faSolTurn()){updatePrompt();message('파를 찾았어!');gameSpeech([turnLine()]);return}message(index+'번째 소리까지 이었어!')
}
function guideKey(){app.querySelectorAll('.white').forEach(b=>b.classList.toggle('lit',+b.dataset.key===task().answer[index]))}
function win(){locked=true;timing=false;const t=task();const value=t.answer.at(-1);const board=$('.board');board.inert=true;message((t.type==='staff'?staffName(value):t.type==='choice'?value:pitchName(value))+' · '+course(lesson).idea);later(()=>gameSpeech(['그래, 잘했어!'],()=>{step++;if(step===tasks[lesson][phase].length){step=0;phase++}if(phase===3)finish();else if(phase===2&&!studioDone)studio();else draw()}),1050)}
function startBeat(){if(timing||locked)return;quiet();index=0;holdStart=null;timing=true;disableKeys(false);clock=performance.now()+beat*2;message('준비 · 하나')
 for(let i=-2;i<=4;i++)later(()=>{if(!timing)return;tone(i===0?90:83,.065,.09,false,true);message(i<0?'준비 · '+(i===-2?'하나':'둘'):'박 · '+(i%4+1))},(i+2)*beat)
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
 if(++index===task().answer.length)win();else if(phase<2)guideKey()
}
function worldEntry(){
 clear()
 app.innerHTML='<section class="menu finish"><img src="assets/sami.webp" alt="삼이"><h1>삼이팡월드</h1><button class="primary" id="school">음악 수업</button> <a href="https://153jacob153-lgtm.github.io/samipang-song-playground/">노래 놀이터</a></section>'
 $('#school').onclick=menu
}
function finish(){clear();let ids=completed();if(!ids.includes(lesson))ids.push(lesson);try{localStorage.setItem('samipang-month2-v1',JSON.stringify(ids))}catch{}
 app.innerHTML=frame()+'<section class="menu finish"><img src="assets/sami.webp" alt="삼이"><h1>'+ (lesson===24?'두 번째 달 연주를 마쳤어!':'혼자서 해냈어!')+'</h1><p>'+lesson+'차시 · '+lessons[lesson].title+'</p><button class="primary" id="next">'+(lesson===13?'삼이팡월드로 날아가기!':lesson===24?'차시 목록으로':'다음 차시로 가자!')+'</button></section>';home();const next=$('#next');next.disabled=true
 narrate(lesson===13?['친구야, 오늘도 정말 잘했어!']:['친구야, 오늘도 정말 잘했어!',lesson===24?'두 번째 달 연주를 마쳤어! 아래 버튼을 누르면 차시 목록으로 돌아가.':'다음 차시로 가자! 아래 버튼을 눌러 봐.']).then(()=>{next.disabled=false});next.onclick=()=>lesson===13?worldEntry():lesson===24?menu():movie(lesson+1)
}

function handArt(hand){const points=[[40,177],[122,69],[198,35],[276,66],[348,115]],outline='M140 350L137 297C110 278 97 262 82 245L22 201C4 183 12 162 29 155C46 149 61 164 73 178L105 213C110 216 115 214 113 203L100 79C97 58 107 45 121 44C136 43 144 55 146 74L158 169C158 174 165 173 165 166L174 35C176 16 187 8 200 10C215 12 221 24 220 42L216 166C216 172 224 173 225 166L255 64C259 47 270 40 281 45C293 50 296 63 292 79L275 190C273 199 282 201 286 191L323 110C331 90 345 85 358 92C372 99 376 113 367 133L325 239C314 267 297 288 278 303L276 350Z';return `<svg class="lg-hand lg-hand-${hand}" viewBox="0 -30 400 370" role="img" aria-label="${hand==='left'?'왼손':'오른손'} 엄지 1부터 새끼손가락 5"><g transform="${hand==='left'?'translate(400 0) scale(-1 1)':''}"><path d="${outline}" fill="#f8d0b2" stroke="#b7866e" stroke-width="3"/></g>${points.map(([x,y],i)=>`<g data-lg-finger="${i+1}"><circle cx="${hand==='left'?400-x:x}" cy="${y-25}" r="23" fill="${['#ed8291','#efba50','#74baa0','#77b4db','#ae96d6'][i]}" stroke="white" stroke-width="3"/><text x="${hand==='left'?400-x:x}" y="${y-17}" text-anchor="middle" font-size="25" font-weight="bold" fill="#26364c">${i+1}</text></g>`).join('')}</svg>`;}
let station=0,round=0,studioDone=false
const staffName=p=>ord[Math.floor(p/2)]+(p%2?' 칸':' 줄')
function showKey(b){
 const board=b.closest('.keys');if(!board)return
 board.querySelectorAll('.chosen').forEach(el=>{el.classList.remove('chosen');if(lesson!==13&&el.dataset.rest!==undefined)el.textContent=el.dataset.rest})
 b.dataset.rest??=b.textContent
 b.textContent=pitchName(+b.dataset.key)
 b.classList.add('chosen')
}
function touchKey(b,onPress,onRelease){
 let stop=null,start=0
 const down=()=>{if(stop||b.disabled||b.closest('[inert]')||onPress()===false)return;start=performance.now();stop=tone(+b.dataset.key,0,.14,true);b.classList.add('depressed')}
 const up=(cancel=false)=>{if(!stop)return;stop();stop=null;b.classList.remove('depressed');if(!cancel)onRelease(performance.now()-start)}
 b.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);down()}
 b.onpointerup=()=>up();b.onpointercancel=()=>up(true);b.onlostpointercapture=()=>up(true)
 b.onkeydown=e=>{if(!e.repeat&&[' ','Enter'].includes(e.key)){e.preventDefault();down()}}
 b.onkeyup=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();up()}}
 b.onclick=e=>{if(e.detail===0&&!stop){down();up()}}
}
function markStaff(pos){
 const svg=$('.staff');if(!svg)return
 svg.querySelector('.placement')?.remove()
 const node=document.createElementNS('http://www.w3.org/2000/svg','g');node.classList.add('placement');node.setAttribute('pointer-events','none')
 node.innerHTML='<ellipse cx="220" cy="'+(105-pos*8)+'" rx="9" ry="6" fill="#355b4f"/><text x="265" y="'+(109-pos*8)+'" class="place-name">'+staffName(pos)+'</text>';svg.append(node)
}
function playableStaff(c){
 const x=42+round%3*9
 let svg='<svg class="staff studio-staff" viewBox="0 0 360 146" aria-label="아래부터 다섯 줄과 네 칸">'
 for(let i=0;i<5;i++)svg+='<path d="M'+x+' '+(105-i*16)+' H337" stroke="#755a43" stroke-width="2"/>'
 if(c.clef)svg+='<text x="'+x+'" y="89" font-size="64">&#xE050;</text>'
 for(const p of c.pool)svg+='<rect data-pos="'+p+'" tabindex="0" role="button" aria-label="'+staffName(p)+'" x="'+(x+18)+'" y="'+(105-p*8-(c.pool.length>5?4:8))+'" width="263" height="'+(c.pool.length>5?8:16)+'" fill="transparent"/>'
 return svg+'</svg>'
}
function studioKeyboard(c){
 const shifted=c.anchor&&round%2
 const t={answer:[],left:c.hand==='left'}
 if(!shifted)return keyHtml(t,false)
 const ns=[55,57,59,60,62,64,65,67,69,71,72]
 return '<div class="keys shifted">'+ns.map(p=>'<button class="white" data-key="'+p+'" aria-label="'+pitchName(p)+' 건반"></button>').join('')+ns.slice(0,-1).map((p,i)=>ns[i+1]-p===2?'<button class="black" data-key="'+(p+1)+'" aria-label="'+pitchName(p+1)+' 건반" style="left:'+((i+1)/ns.length*100)+'%"></button>':'').join('')+'</div>'
}
const fingerNames=['엄지','검지','중지','약지','새끼']
function labelAt(c,v,len){
 if(c.staff)return staffName(v)+(c.clef&&v===2?' · 솔':'')
 let name=pitchName(v)
 if(c.hand){const i=c.hand==='left'?4-c.pool.indexOf(v):c.pool.indexOf(v);if(i>=0&&i<5)name+=' · '+fingerNames[i]+' '+(i+1)+'번'}
 if(c.rhythm)name+=' · '+(len===2?'2분음표 두 박':'4분음표 한 박')
 return name
}
function cueAt(c,v,on){
 const el=app.querySelector(c.staff?'[data-pos="'+v+'"]':'[data-key="'+v+'"]')
 el?.classList.toggle('lit',on)
}
function displayAt(c,v,len,demonstrating){
 const target=app.querySelector(c.staff?'[data-pos="'+v+'"]':'[data-key="'+v+'"]')
 if(c.staff)markStaff(v);else if(target)showKey(target)
 if(c.hand){
  const number=c.hand==='left'?5-c.pool.indexOf(v):1+c.pool.indexOf(v)
  app.querySelectorAll('[data-lg-finger]').forEach(el=>el.classList.toggle('current',+el.dataset.lgFinger===number))
 }
 $('.identity').textContent=labelAt(c,v,len)
 if(demonstrating&&!c.staff)tone(v,len*.67)
 if(c.staff&&c.clef)tone([64,65,67,69,71,72,74,76,77][v],.55)
 if(demonstrating&&target&&!c.staff){
  const hopper=$('.hopper');if(hopper)hopper.style.left=(target.offsetLeft+target.offsetWidth/2)+'px'
 }
}
function studio(){
 clear();const at=scene,c=course(lesson),[mode,title]=stations[station],limit=counts[lesson][station]
 let {notes,lengths}=practiceRound(lesson,station,round)
 let expected=[],durations=[],cursor=0,active=false,composing=false,parcel=false,heldFor=0,busy=false
 let turnBoundary=Promise.resolve()
 let pickup=null, lastAccepted=null, lastAcceptedAt=0
 const guide=mode==='follow'||mode==='post'
 const primary={follow:c.staff?3:c.rhythm?5:0,post:c.staff?4:1,missing:c.staff?10:2,make:6,echo:7}[mode]
 const intro=workshopLines[primary]
 const simple=lesson===13
 app.innerHTML=frame()+'<section class="speech"><img src="assets/'+voice[intro].role+'.webp" alt=""><div class="bubble"><small>'+title+' · '+(round+1)+' / '+limit+'</small><span class="direction"></span></div></section><section class="board studio"><div class="ribbon"></div><div class="model"></div><div class="pieces"></div><div class="instrument"></div><strong class="identity" aria-live="polite"></strong><p class="msg" aria-live="polite"></p><div class="tools"></div></section>';home()
 $('.studio').classList.toggle('simple-thirteen',simple)
 $('.direction').textContent=intro
 $('.ribbon').textContent=['시범 따라 하기','편지 배달','빈자리 찾기','만들고 다시 연주','기억 연주'][station]
 $('.instrument').innerHTML=c.staff?playableStaff(c):studioKeyboard(c)
 if(c.hand)$('.model').innerHTML=handArt(c.hand)
 if(!c.staff){const hopper=document.createElement('img');hopper.src='assets/sami.webp';hopper.alt='';hopper.className='hopper';$('.keys').append(hopper)}
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const current=()=>scene===at
 function strip(seq,shown){
  $('.pieces').innerHTML=''
  seq.forEach((v,i)=>{const span=document.createElement('span');span.className='chip';span.textContent=shown?labelAt(c,v,lengths[i]):'♪';$('.pieces').append(span)})
 }
 function clearMarks(){
  app.querySelectorAll('.lit,.chosen,.current').forEach(el=>{el.classList.remove('lit','chosen','current');if(lesson!==13&&el.dataset.rest!==undefined)el.textContent=el.dataset.rest})
  $('.placement')?.remove();$('.identity').textContent='';$('.hopper')?.classList.remove('visible')
 }
 async function speak(line){
  await turnBoundary
  if(!current())return
  $('.direction').textContent=line
  await narrate([line])
 }
 async function playback(seq,lens){
  active=false
  $('.hopper')?.classList.add('visible')
  for(let i=0;i<seq.length;i++){
   if(!current())return
   const dur=lens[i]||1
   if(lesson===14){app.querySelector('.instrument .lit')?.classList.remove('lit');cueAt(c,seq[i],true)}
   displayAt(c,seq[i],dur,true);$('.pieces .chip:nth-child('+(i+1)+')')?.classList.add('sounding')
   await wait(c.rhythm?dur*beat:850)
   if(!current())return
   $('.sounding')?.classList.remove('sounding')
  }
  if(current())clearMarks()
 }
 function target(){
  if(!current())return
  const v=expected[cursor];app.querySelectorAll('.lit').forEach(el=>el.classList.remove('lit'))
  if(guide&&!composing&&v!==undefined&&mode!=='post')cueAt(c,v,true)
  if(mode==='follow'&&v!==undefined){
   const first=cursor===0?'먼저 ':'이어서 '
   $('.direction').textContent=first+labelAt(c,v,durations[cursor])+' · 빛나는 자리를 눌러 봐!'
  }
  if(mode==='post')$('.direction').textContent=round?'한 번 더 편지를 눌러서 배달해 보자!':'먼저 편지를 눌러 봐!'
  if(c.score&&guide&&!composing){$('.model').innerHTML=staffSvg({score:[({60:-2,62:-1,64:0})[v]],reference:true,phrase:durations[cursor]===2},false)
   if(durations[cursor]===2)$('.model ellipse')?.setAttribute('fill','#fff8e9')}
  if(mode==='post'){
   parcel=false
   $('.pieces').innerHTML='<button class="letter action-cue" draggable="true">✉　'+labelAt(c,v,durations[cursor])+'</button>'
   const letter=$('.letter')
   function take(){if(!active||parcel)return;parcel=true;cueAt(c,v,true);$('.direction').textContent=labelAt(c,v,durations[cursor])+' 자리에 편지를 놓아 줘.';letter.classList.remove('action-cue');letter.classList.add('carried');message('같은 자리에 놓아 봐.')
    if((simple||round===0)&&cursor===0){pickup=speak('편지를 집었어! 이제 빛나는 자리에 놓아 줘.').then(()=>{if(current()&&parcel&&simple)$('.direction').textContent='편지를 집었어! 이제 빛나는 자리의 건반을 눌러 봐!'});$('.again').disabled=true}
   }
   letter.onclick=take
   letter.onpointerdown=e=>{if(!active)return;take();letter.setPointerCapture(e.pointerId)}
   if(simple)letter.draggable=false
   letter.onpointerup=e=>{const dst=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key],[data-pos]');if(dst&&$('.instrument').contains(dst))deliver(Number(dst.dataset.key??dst.dataset.pos))}
   letter.ondragstart=e=>{take();e.dataTransfer.setData('text/plain','letter')}
  }
 }
 function deliver(v){if(active&&parcel){if(!c.staff)tone(v,.4);accept(v,0)}}
 async function arm(){
  if(!current())return
  clearMarks();cursor=0
  const instruction=composing?'마음에 드는 자리 네 곳을 눌러 봐!':mode==='missing'?'물음표 자리 하나를 찾아 눌러 봐!':mode==='echo'||mode==='make'?'기억한 순서대로 눌러 봐!':'이제 네 차례야!'
  $('.direction').textContent=instruction
  if(!composing&&round===0&&!simple&&lesson!==14){
   await narrate(['이제 네 차례야!']);if(!current())return
  }
  $('.direction').textContent=instruction
  if(!composing&&(simple||lesson===14||round>0)){
   if(simple&&mode==='missing')turnBoundary=narrate(['빈자리에 들어갈 소리를 찾아 줘.'],'물음표는 어떤 계이름일지 눌러 보자!')
   else if(simple&&mode==='post')turnBoundary=narrate(['편지를 눌러 집고, 그림과 같은 자리에 놓아 줘.'],round?'한 번 더 편지를 눌러서 배달해 보자!':'먼저 편지를 눌러 봐!')
   else turnBoundary=narrate(['이제 네 차례야!'])
  }
  active=true;$('.studio').dataset.state=composing?'compose':'respond'
  if(composing){strip([0,0,0,0],false);message('마음에 드는 자리 네 곳을 골라 봐.');c.pool.forEach(v=>cueAt(c,v,true));return}
  if(mode==='missing'){strip(notes,true);$('.pieces').lastElementChild.textContent='?'}else strip(expected,mode==='follow'||simple&&mode==='make')
  if(simple&&mode==='missing'){
   const missing=notes.at(-1)
   for(const key of app.querySelectorAll('[data-key]')){
    const pitch=Number(key.dataset.key)
    key.textContent=pitch===missing?'?':notes.includes(pitch)?pitchName(pitch):''
   }
   $('.direction').textContent='물음표는 어떤 계이름일지 눌러 보자!'
  }
  if(simple&&mode==='make'&&!composing)$('.direction').textContent='네가 만든 계이름을 보고 차례로 눌러 봐!'
  message(mode==='missing'?'마지막 자리 하나를 찾아 봐.':'이제 네 차례야!');target()
 }
 async function retry(line){
  active=false;$('.again').disabled=true
  await wait(850);if(!current())return
  await speak(line);if(!current())return
  active=true;$('.again').disabled=false
  if(mode==='post'&&parcel){
   cueAt(c,expected[cursor],true)
   $('.direction').textContent=labelAt(c,expected[cursor],durations[cursor])+' 자리에 편지를 놓아 줘.'
  }else if(composing){$('.direction').textContent='마음에 드는 자리 네 곳을 눌러 봐!'}
  else target()
 }
 async function accept(v,duration){
  if(!active||busy||!current())return
  if(mode==='post'&&!parcel){message('편지를 먼저 집어 봐.');return}
  if(pickup){active=false;await pickup;if(!current())return;pickup=null;active=true;$('.again').disabled=false}
  if(simple&&!composing&&v!==expected[cursor]&&v===lastAccepted&&performance.now()-lastAcceptedAt<380)return
  if(!composing)displayAt(c,v,durations[cursor]||1,false)
  if(composing){
   if(!c.pool.includes(v)){message('빛나는 자리에서 골라 봐.');retry('빛나는 자리에서 다시 골라 봐.');return}
   notes.push(v);lengths.push(c.rhythm&&duration>beat*1.42?2:1);displayAt(c,v,lengths.at(-1),false)
   $('.pieces').children[notes.length-1].textContent=labelAt(c,v,lengths.at(-1))
   if(notes.length===4){$('.studio').dataset.state='demo';active=false;composing=false;expected=[...notes];durations=[...lengths];reproduce()}
   return
  }
  if(simple&&mode==='post'&&v===expected[cursor]){
   const letter=$('.letter'),key=$('[data-key="'+v+'"]'),from=letter.getBoundingClientRect(),to=key.getBoundingClientRect()
   const stamp=document.createElement('span');stamp.className='delivered-letter';stamp.textContent='✉';key.append(stamp)
   stamp.animate([{transform:'translate('+ (from.x+from.width/2-to.x-to.width/2)+'px,'+(from.y+from.height/2-to.y-to.height*.68)+'px) scale(1.6)'},{transform:'translate(0,0)'}],{duration:520,easing:'ease-out'})
  }
  if(v!==expected[cursor]){message(labelAt(c,v,durations[cursor])+' · 다시 찾아 봐.');retry(guide?'빛나는 자리에서 다시 골라 봐.':'다시 해 보자!');return}
  if(c.rhythm&&mode!=='post'&&Math.abs(duration/beat-durations[cursor])>.54){message('누르고 있는 길이도 맞춰 봐. '+labelAt(c,v,durations[cursor]));retry('손을 떼는 순간도 들어 봐. 짧은 음은 한 박, 긴 음은 두 박이야.');return}
  const chip=mode==='missing'?$('.pieces').lastElementChild:$('.pieces').children[cursor];if(chip&&mode!=='post'){chip.textContent=labelAt(c,v,durations[cursor]);chip.classList.add('collected')}
  lastAccepted=v;lastAcceptedAt=performance.now();cursor++
  if(cursor===expected.length){active=false;payoff();return}
  message(labelAt(c,v,durations[cursor-1])+' · 다음 자리로!');target()
 }
 async function reproduce(){await wait(950);if(!current())return;await speak(workshopLines[8]);if(!current())return;strip(notes,true);await playback(notes,lengths);if(current())await arm()}
 async function payoff(){
  busy=true
  $('.studio').dataset.state='feedback'
  $('.tools').replaceChildren()
  $('.instrument').inert=true
  app.querySelectorAll('.studio .lit').forEach(el=>el.classList.remove('lit'))
  $('.ribbon').textContent='방금 찾은 순서'
  $('.identity').textContent=labelAt(c,expected.at(-1),durations.at(-1))
  strip(expected,true)
  const feedback=station===stations.length-1&&!simple&&(lesson!==14||round===limit-1)?c.idea:'잘했어!'
  message(feedback)
  $('.direction').textContent=feedback
  await turnBoundary
  if(!current())return
  if(round===limit-1&&station===stations.length-1&&!simple){
   await wait(1100);if(!current())return
   await speak(lessons[lesson].recap);if(!current())return
  }
  later(()=>{
   round++
   if(round===limit){station++;round=0}
   if(station===stations.length){studioDone=true;draw()}else studio()
  },round===limit-1?1900:3000)
 }
 function wire(){
  app.querySelectorAll('[data-key],[data-pos]').forEach(b=>{
   const v=+(b.dataset.key??b.dataset.pos)
   if(c.staff){b.onclick=()=>accept(v,0);b.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();accept(v,0)}}}
   else touchKey(b,()=>{if(!active||busy||mode==='post'&&!parcel)return false;showKey(b);return true},ms=>accept(v,ms))
   b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();deliver(v)}
  })
 }
 async function present(replayRequested=false){
  active=false
  if(!current())return
  $('.studio').dataset.state='demo'
  const replay=$('.again');replay.disabled=true
  if(simple&&mode==='post'&&!round)await speak('이번에는 편지 배달이야.')
  else if(simple&&mode==='missing'&&!round)await speak('이번에는 마지막 자리가 비었어.')
  else if(round===0||replayRequested)await speak(intro)
  else{
   if(simple&&mode==='missing')await narrate(['빈자리에 들어갈 소리를 찾아 줘.'],'이번에도 물음표 자리를 찾아보자!')
   else await speak('한 번 더 해 보자!')
   if(!current())return
   if(mode==='post')$('.direction').textContent='한 번 더 편지를 눌러서 배달해 보자!'
   if(mode==='missing')$('.direction').textContent='이번에도 물음표 자리를 찾아보자!'
  }
  if(!current())return
  if(mode==='make'){notes=[];lengths=[];composing=true;await arm();if(current()&&replay.isConnected)replay.disabled=false;return}
  if(!simple||mode!=='post'){
   if(!round||replayRequested)$('.direction').textContent='삼이가 먼저 보여 줄게. 잘 보고 들어 봐!'
   strip(notes,true);await playback(notes,lengths)
  }
  if(!current())return
  expected=mode==='missing'?[notes.at(-1)]:[...notes]
  durations=mode==='missing'?[lengths.at(-1)]:[...lengths]
  await arm();if(current()&&replay.isConnected)replay.disabled=false
 }
 $('.tools').innerHTML='<button class="again">시범 다시 보기</button>';$('.again').onclick=()=>{if(!busy&&active&&!pickup){if(simple&&mode==='make'&&!composing){active=false;$('.again').disabled=true;reproduce().then(()=>{if(current()&&$('.again'))$('.again').disabled=false})}else present(true)}}
 wire();present()
}
function opening(){
 app.innerHTML='<section class="movie opening"><video playsinline preload="auto" aria-label="삼이팡 로고송" src="https://153jacob153-lgtm.github.io/samipang-month-one/assets/music-video/samipang-opening.mp4"></video><div><button id="song" hidden>소리 켜고 시작</button> <button id="skip">차시 선택으로</button></div></section>'
 const v=$('video'), start=$('#song')
 function play(){v.play().then(()=>{start.hidden=true}).catch(()=>{start.hidden=false})}
 v.onended=menu;start.onclick=play;$('#skip').onclick=menu;play()
}
const requestedLesson=Number(new URLSearchParams(location.search).get('lesson'))
if(lessons[requestedLesson])movie(requestedLesson)
else opening()
