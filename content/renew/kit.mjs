// Build-time helpers. The public question file never contains the key or solution.
export function q(ref,prompt,choices,key,explanation,figure) {
  if (!Number.isInteger(key) || key<1 || key>5 || choices.length!==5 ||
      new Set(choices.map(String)).size!==5 || !prompt.trim() || !explanation.trim()) {
    throw Error('문항 또는 정답 형식 오류 '+prompt)
  }
  const text=prompt.trim().replace(/([^\n])\n(?=[ㄱㄴㄷ]\. )/g,'$1\n\n')
  return {ref, prompt:text, choices:choices.map(v=>String(v).trim()), key, explanation, figure}
}

export function table(headers, rows) {
  if (!rows.length || rows.some(row=>row.length!==headers.length)) throw Error('표의 열 확인 '+headers)
  return [headers,headers.map(()=>'---'),...rows].map(row=>'|'+row.map(cell=>String(cell).replaceAll('|','\\|')).join('|')+'|').join('\n')
}

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function svg(caption,height,inner) {
  if(!caption || !(height>0) || /NaN|undefined|<script|<foreignObject/i.test(inner)) throw Error('그림 확인 '+caption)
  return {caption, body:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 ${height}" width="600" height="${height}" font-family="Pretendard, Malgun Gothic, sans-serif" font-size="18" fill="#173833">
<title>${escape(caption)}</title><rect width="600" height="${height}" fill="white"/>${inner}</svg>`}
}

// The points determine both the curve and the labelled ticks, including unequal time intervals.
export function graph(caption,xTitle,yTitle,points) {
  const xs=[...new Set([0,...points.map(p=>p[0])])]
  const ys=[...new Set([0,...points.map(p=>p[1])])]
  const x=v=>74+480*v/Math.max(...xs)
  const y=v=>250-183*v/Math.max(...ys)
  if(points.some(([a,b])=>a<0||b<0)) throw Error('음수 축 확인 '+caption)
  return svg(caption,318,`
    <g text-anchor="middle" font-weight="600"><text x="300" y="31">${escape(yTitle)}</text>
    <text x="314" y="306">${escape(xTitle)}</text></g>
    ${xs.map(a=>`<path d="M${x(a)} 67 V250" stroke="#c7d9d7" stroke-dasharray="5 4"/><text x="${x(a)}" y="274" text-anchor="middle">${a}</text>`).join('')}
    ${ys.filter(Boolean).map(b=>`<path d="M74 ${y(b)} H554" stroke="#c7d9d7" stroke-dasharray="5 4"/><text x="60" y="${y(b)+6}" text-anchor="end">${b}</text>`).join('')}
    <path d="M74 49 V250 H577" stroke="#173833" stroke-width="2" fill="none"/>
    <polyline points="${points.map(([a,b])=>x(a)+','+y(b)).join(' ')}" fill="none" stroke="#057c76" stroke-width="4"/>
    ${points.map(([a,b])=>`<circle cx="${x(a)}" cy="${y(b)}" r="5" fill="#6938a3"/>`).join('')}`)
}
