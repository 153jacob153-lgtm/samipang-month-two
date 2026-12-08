const recordings=[[57,'A3'],[60,'C4'],[63,'Ds4'],[66,'Fs4'],[69,'A4'],[72,'C5']]
const buffers=new Map()
let loading
export function preparePiano(ctx){
 if(!loading)loading=Promise.all(recordings.map(async ([note,file])=>{
  const response=await fetch('assets/piano/'+file+'.mp3')
  if(!response.ok)throw Error('piano '+file)
  buffers.set(note,await ctx.decodeAudioData(await response.arrayBuffer()))
 })).catch(error=>{loading=null;throw error})
 return loading
}
export function pianoSource(ctx,note){
 if(!buffers.size)return null
 const base=[...buffers.keys()].reduce((best,key)=>Math.abs(key-note)<Math.abs(best-note)?key:best)
 const source=ctx.createBufferSource()
 source.buffer=buffers.get(base)
 source.playbackRate.value=2**((note-base)/12)
 return source
}
export function pitchName(note){
 const label=['도','도♯','레','레♯','미','파','파♯','솔','솔♯','라','라♯','시'][note%12]
 return note===72?'높은 도':label
}
