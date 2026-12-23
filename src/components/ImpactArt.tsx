import type { Pattern } from '../data/modelTypes'

// Four cross-sections of the same landscape. Colour indicates the scenario, not ecosystem damage.
export function ImpactArt({ slide, pattern }: { slide: number; pattern?: Pattern }) {
  const sky = pattern === 'High' ? '#e56a62' : pattern === 'Moderate' ? '#ffda48' : pattern === 'Low' ? '#61c88d' : '#bbc9ca'
  const water = slide === 2
  const soil = slide === 1
  const y = water ? 116 : soil ? 160 : 236
  return <svg viewBox="0 0 520 300" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="impact-sky" x2="0" y2="1"><stop stopColor={sky}/><stop offset="1" stopColor="#fff0c8"/></linearGradient>
      <linearGradient id="impact-depth" x2="0" y2="1"><stop stopColor={water?'#32999b':'#965b3d'}/><stop offset="1" stopColor={water?'#083848':'#492f2b'}/></linearGradient>
      <g id="impact-pine"><path d="M0 0V-75" stroke="#173c35" strokeWidth="4"/><path d="M0-99L-17-62L-9-65L-26-36L-13-39L-33-10Q0-18 33-10L14-39L26-36L9-65L17-62Z" fill="currentColor"/></g>
      <g id="impact-fish"><path d="M-44 0Q-12-26 23-2L42-16L37 0L42 16L23 3Q-10 27-44 0" fill="#f9ce84"/><path d="M-19-11Q-8-2-18 10M-3-2L10 6" stroke="#c97c4c" strokeWidth="3" fill="none"/><circle cx="-29" cy="-2" r="2.7" fill="#193b39"/></g>
    </defs>
    <rect width="520" height="300" fill="url(#impact-sky)"/>
    <circle cx="368" cy={water?53:85} r={water?34:59} fill="#fff6c8"/>
    <g transform={'translate(0 '+y+')'}>
      <path d="M0-90L70-55L190-96L244-63L312-76L438-32L520-85V35H0Z" fill="#588785" opacity=".46"/>
      <path d="M0-50Q88-100 210-40T520-65V52H0Z" fill="#427774"/>
      {Array.from({length:31},(_,i)=><use key={i} href="#impact-pine" transform={'translate('+i*18+' 6) scale('+(.3+(i*17%9)/22)+')'} color="#235950"/>)}
      <path d="M0-14Q130-39 270-9T520-19V230H0Z" fill="#77944e"/>
    </g>
    {pattern && pattern!=='Low' && <g opacity={pattern==='High'?.46:.22} fill={sky}>
      <path d={`M0 18 Q140 86 289 36 T520 47 V${y}H0Z`}/>
      <path d={`M0 64 Q240 5 520 92 V${y}H0Z`}/>
    </g>}
    {slide===0&&<>
      {Array.from({length:10},(_,i)=><g key={i} transform={'translate('+i*24+' '+(105+i*19%66)+')'}>
        <rect width="26" height="115" fill={i%2?'#426865':'#315452'}/>
        {Array.from({length:5},(_,k)=><path key={k} d={'M4 '+(10+k*11)+'h16'} stroke="#edca86" strokeWidth="3" strokeDasharray="4 3"/>)}
      </g>)}
      <path d="M0 230Q180 191 520 240V300H0" fill="#183f39"/>
      <path d="M0 271Q193 220 520 254" stroke="#d2b780" strokeWidth="24" fill="none"/>
      <g transform="translate(300 127)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M0 63L-11 95L-39 118M1 62L24 92L39 123" fill="none" stroke="#102f32" strokeWidth="15"/>
        <path d="M-47 120H-34M35 125H51" stroke="#fff3ce" strokeWidth="7"/>
        <path d="M-16 65L-12 25Q-4 11 12 19L18 66Z" fill="#e86b3b"/>
        <path d="M-3 30L17 50L42 34" fill="none" stroke="#ffae60" strokeWidth="10"/>
        <circle cy="1" r="14" fill="#af6340"/><path d="M-12 10Q-29-12-3-17Q11-16 14-9L-1-4Z" fill="#112f30"/>
      </g>
      <use href="#impact-pine" transform="translate(457 273) scale(2)" color="#154038"/>
      {[0,1,2].map(i=><path key={i} d={'M62 '+(50+i*13)+'q65 -26 131 5t99 0'} fill="none" stroke="#fff7d7" strokeWidth="3" opacity=".85"/>)}
    </>}
    {(soil||water)&&<>
      <rect y={y} width="520" height={300-y} fill="url(#impact-depth)"/>
      {Array.from({length:47},(_,i)=><circle key={i} cx={i*137%520} cy={y+9+i*29%(292-y)} r={i%3+1} fill="#ffe3a5" opacity=".35"/>)}
      {[110,177,245,321,395].map((x,i)=><g key={x} transform={'translate('+x+' '+(y-93-i%2*27)+')'} stroke="#fff9db" fill="none" strokeWidth="2.5">
        <path d="M0 0l-19 82" strokeDasharray="5 6"/><path d="M-26 70L-19 82L-8 74"/>
      </g>)}
    </>}
    {soil&&<>
      <path d="M0 180Q104 152 251 178T520 180" fill="none" stroke="#c78b50" strokeWidth="18"/>
      <use href="#impact-pine" transform="translate(261 165) scale(1.55)" color="#143e38"/>
      {[-1,1].map(side=><g key={side} transform={'translate(261 162) scale('+side+' 1)'} stroke="#ffcf85" strokeLinecap="round" fill="none">
        <path d="M0 0Q4 33 78 44T188 92M0 0Q14 48 22 117" strokeWidth="6"/>
        <path d="M22 80L62 103L76 120M70 43L93 91L131 108M107 51L170 47L214 64M93 91L88 124" strokeWidth="3"/>
      </g>)}
    </>}
    {water&&<>
      <path d="M0 117H520M62 130H150M240 132H390M177 145H260" stroke="#abf4dc" strokeWidth="4"/>
      {[0,1,2,3,4].map(i=><use key={i} href="#impact-fish" transform={'translate('+(100+i*79)+' '+(175+i*37%87)+') scale('+(i===2?1.25:.67)+')'}/>)}
      {Array.from({length:22},(_,i)=><path key={i} d={'M'+i*25+' 307q-19 -24 3 -'+(28+i*19%41)+'q8 36 -3 68'} fill="#48937a"/>)}
    </>}
    {slide===3&&<>
      <path d="M-30 269Q160 184 558 218" stroke="#2a4031" strokeWidth="20" fill="none"/>
      {Array.from({length:11},(_,i)=><ellipse key={i} cx={35+i*47} cy={i%2?258:165} rx="21" ry="53" transform={'rotate('+(i%2?-48:42)+' '+(35+i*47)+' '+(i%2?258:165)+')'} fill={i%3?'#28634c':'#90b652'}/>)}
      <path d="M255 184L251 211M276 184L279 210" stroke="#372d26" strokeWidth="5"/>
      <path d="M150 192L212 144Q245 58 298 82Q335 97 307 164Q270 226 204 173Z" fill="#e5803e"/>
      <path d="M207 146Q244 34 307 83L321 103L276 109Q258 93 249 146L142 192Z" fill="#123d40"/>
      <path d="M184 171Q222 102 269 126Q264 167 184 171" fill="#307473"/>
      <circle cx="295" cy="94" r="6" fill="#fff5cd"/><circle cx="297" cy="94" r="3"/><path d="M316 95L355 106L315 112Z" fill="#302c26"/>
    </>}
  </svg>
}
