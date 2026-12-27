import {q,table,svg} from './kit.mjs'
export {q,table,svg}
export function data(ref,lead,rows,ask,choices,key,why,fig) {
  const [head,...values]=rows.split(';').map(r=>r.split('|'))
  return q(ref,lead+'\n\n'+table(head,values)+'\n\n'+ask,choices.split(';'),key,why,fig)
}
export function flow(title,rows) {
  return svg(title,rows.length*82+10,rows.map((row,i)=>row.map((s,j)=>{
    const w=600/row.length, x=(j+.5)*w, y=46+82*i
    return `<rect x="${x-w/2+14}" y="${y-28}" width="${w-28}" height="56" rx="9" fill="${j%2?'#fff0ca':'#def4f2'}"/>
    <text x="${x}" y="${y+6}" font-size="17" text-anchor="middle">${s}</text>`+
      (j<row.length-1?`<text x="${x+w/2}" y="${y+6}" font-size="20" text-anchor="middle">→</text>`:'')
  }).join('')).join(''))
}
