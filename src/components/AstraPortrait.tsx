export function AstraPortrait({smoke}:{smoke:boolean}){
 return <svg className="astra-portrait" viewBox="0 0 160 160" role="img" aria-label={smoke?'Walker wearing an N95 for smoke particles':'Walker without a respirator. Particle exposure unknown.'}>
  <circle cx="80" cy="80" r="78" fill="#12292b" stroke="#d9eddc" strokeWidth="2"/>
  <path fill="#498679" d="M23 130Q25 115 60 108L90 105Q119 107 136 132Q81 183 23 130"/>
  <path fill="#be7751" d="M56 74L54 113Q73 139 92 119L90 95Z"/>
  <path fill="#e8aa77" d="M48 62Q44 23 89 23Q119 24 115 62L125 78Q127 82 117 82L113 101Q110 112 96 111Q75 108 61 88Z"/>
  <path fill="#8f503e" d="M108 92L116 90L114 94Z"/>
  <path fill="#10202a" d="M55 96Q31 86 35 53Q27 54 26 64Q25 32 50 31Q47 19 41 21Q53 14 69 20Q103 3 125 31Q123 47 97 45L105 38Q89 53 74 50L68 76Z"/>
  <ellipse cx="62" cy="77" rx="10" ry="13" fill="#df996a"/>
  <path d="M63 80Q56 66 57 78M99 57Q106 54 112 57" fill="none" stroke="#49302e" strokeWidth="3" strokeLinecap="round"/>
  <ellipse cx="107" cy="64" rx="3.1" ry="4" fill="#132124"/>
  <path d="M54 107L77 132L63 151L41 114ZM92 112L80 132L101 146L107 111Z" fill="#81b8a2"/>
  {smoke&&<g className="astra-fit">
    <path d="M102 77L40 36M91 96L52 98" stroke="#ffce52" strokeWidth="3.5"/>
    <path d="M85 78L116 67Q142 75 120 108L99 115L81 99Z" fill="#f4f8ee" stroke="#92b8bd" strokeWidth="1.5"/>
    <path d="M85 80L105 99L128 91L120 108L99 115L81 99Z" fill="#c3dada"/>
    <path d="M107 71L117 68L125 74M105 99L100 114" fill="none" stroke="#869ba0" strokeWidth="2"/>
    <text x="97" y="91" fontSize="10" fontWeight="700" fill="#284e58">N95</text>
  </g>}
 </svg>
}
