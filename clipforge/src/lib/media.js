export function formatTime(seconds=0) {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`
}
export function uid() { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}` }
export function getDuration(file) {
  return new Promise((resolve,reject) => {
    const url = URL.createObjectURL(file), video = document.createElement('video')
    video.preload='metadata'; video.onloadedmetadata=()=>{URL.revokeObjectURL(url);resolve(video.duration||0)}
    video.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Could not read video metadata'))}
    video.src=url
  })
}
export function suggestSegments(duration, count=4) {
  if (!duration || duration < 3) return []
  const usable = Math.max(3, Math.min(58, duration/count*.72))
  const startMax = Math.max(0, duration-usable)
  return Array.from({length:Math.min(count, Math.max(1,Math.floor(duration/3)))},(_,i)=>{
    const start = Math.min(startMax, Math.max(0, (duration/count)*i + (duration/count-usable)/2))
    return {id:uid(),start,end:Math.min(duration,start+usable),caption:['THE MOMENT THAT CHANGES EVERYTHING','THIS PART IS WORTH HEARING','A DETAIL MOST PEOPLE MISS','REMEMBER THIS'][i%4],score:Math.min(97,72+((Math.round(start*7)+i*11)%25))}
  })
}
export async function detectBeats(file) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)()
  try {
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
    const data = buffer.getChannelData(0), rate = buffer.sampleRate
    const windowSize = 1024, hop = 512, energy=[]
    for(let i=0;i+windowSize<data.length;i+=hop){
      let sum=0; for(let j=0;j<windowSize;j+=8) sum += data[i+j]*data[i+j]
      energy.push({t:i/rate,e:sum/(windowSize/8)})
    }
    const avg=energy.reduce((s,x)=>s+x.e,0)/Math.max(1,energy.length)
    const beats=[]
    for(let i=2;i<energy.length-2;i++){
      const x=energy[i]
      if(x.e>avg*2.1 && x.e>energy[i-1].e && x.e>=energy[i+1].e && (!beats.length || x.t-beats.at(-1)>.22)) beats.push(x.t)
    }
    return beats.slice(0,300)
  } finally { await ctx.close() }
}
