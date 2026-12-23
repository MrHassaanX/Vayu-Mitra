// Quiet filtered noise with separate inhale and exhale envelopes. No microphone.
export function walkingBreath(){
 const context=new AudioContext()
 const rate=context.sampleRate
 const buffer=context.createBuffer(1,rate*12,rate)
 const samples=buffer.getChannelData(0)
 let smooth=0
 for(let i=0;i<samples.length;i++){
  const t=i/rate%4
  const inhale=t<1.6
  const phase=inhale?t/1.6:(t-1.6)/2.4
  const amplitude=Math.sin(Math.PI*phase)**2*(inhale?.16:.22)
  smooth+=(Math.random()*2-1-smooth)*(inhale?.18:.085)
  samples[i]=smooth*amplitude
 }
 const source=context.createBufferSource()
 source.buffer=buffer
 source.loop=true
 const filter=context.createBiquadFilter()
 filter.type='bandpass'
 filter.frequency.value=790
 filter.Q.value=.6
 source.connect(filter).connect(context.destination)
 source.start()
 void context.resume()
 return ()=>{source.stop();void context.close()}
}
