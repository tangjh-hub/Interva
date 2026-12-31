export function mascot(pet:number,accent:string){
let fur=['#fffaf1','#505876','#ffbc73'][pet],shadow=['#ccc1ce','#22273c','#c47051'][pet],eye=pet==1?'#fff2a8':'#33283c'
return `<svg viewBox="0 0 160 160"><defs><radialGradient id="coat" cx=".39" cy=".29" r=".75"><stop stop-color="${fur}"/><stop offset=".62" stop-color="${fur}"/><stop offset="1" stop-color="${shadow}"/></radialGradient></defs>
<ellipse cx="82" cy="149" rx="52" ry="6" fill="#45315933"/><path d="M111 135Q157 144 145 103" stroke="${shadow}" stroke-width="18" stroke-linecap="round" fill="none"/>
<ellipse cx="80" cy="116" rx="42" ry="35" fill="url(#coat)"/>
<path fill="url(#coat)" d="M24 66Q18 8 35 14Q53 19 62 32Q80 27 98 32Q132 0 135 24L136 66C158 140 3 140 24 66"/>
<path fill="#ed989d" opacity=".7" d="M32 51L32 24Q44 28 51 37ZM110 37Q122 26 128 24L128 52Z"/>
${pet==2?'<path d="M60 32l7 16 2-18 9-1 3 22 8-21 10 2-6 16 17-12" fill="#ce764e"/>':''}
<g class="eyes" fill="${eye}"><ellipse cx="54" cy="75" rx="7" ry="9"/><ellipse cx="106" cy="75" rx="7" ry="9"/><g fill="white"><circle cx="52" cy="72" r="2.6"/><circle cx="104" cy="72" r="2.6"/></g></g>
<g fill="#f997a2" opacity=".65"><ellipse cx="42" cy="88" rx="10" ry="5"/><ellipse cx="118" cy="88" rx="10" ry="5"/></g><path d="M72 86Q75 91 80 85Q85 91 88 86M80 85v-3" stroke="${eye}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M75 80Q80 77 85 80L80 85Z" fill="#d78184"/>
<path d="M42 110Q80 127 118 110L116 121Q80 136 44 121Z" fill="${accent}"/><circle cx="80" cy="126" r="9" fill="#ffbd49"/><circle cx="78" cy="123" r="3" fill="#fff4bc"/>
<g fill="url(#coat)"><ellipse cx="57" cy="141" rx="17" ry="11"/><ellipse cx="103" cy="141" rx="17" ry="11"/></g></svg>`}
