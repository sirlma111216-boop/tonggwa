import {lesson, svg} from './kit.mjs'

export const ink='#213e54', blue='#155da0', teal='#046858', red='#ae3e18', mint='#dbf4ee', sky='#e1efff', peach='#ffebd8'
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const txt=(x,y,s,color=ink,size=20)=>`<text x="${x}" y="${y}" fill="${color}" font-weight="600" text-anchor="middle" font-size="${size}">${escape(s)}</text>`
export const path=(d,c=ink,w=2,fill='none',dash='')=>`<path d="${d}" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-dasharray="${dash}"/>`
export const box=(x,y,w,h,c=mint,r=8)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
export const dot=(x,y,r,c=teal,border=c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${border}" stroke-width="2"/>`
export function arrow(x,y,u,v,c=teal){
  const a=Math.atan2(v-y,u-x)*180/Math.PI
  return path(`M${x} ${y} L${u} ${v}`,c,3)+`<path transform="translate(${u} ${v}) rotate(${a})" d="M0 0L-12 -6V6Z" fill="${c}"/>`
}
export const fig=(caption,height,...parts)=>svg(caption,height,parts.flat().join(''))
export const steps=(...lines)=>lines.map((s,i)=>(i+1)+'. '+s).join('\n')

// Each diagram uses a new situation. Only the links refer to the actual paper.
export function revisit(refs,title,concept,problem,solution,check,figure,slot='A1'){
  if(!figure)throw Error(title+' 그림 누락')
  return {...lesson(slot,title,concept,problem,solution,check,figure),papers:refs.split(' ')}
}

// Generate the final choice from the statements, since option orders vary by paper.
export function choose(refs,title,concept,problem,statements,choices,checks,note,figure,slot='A1'){
  const labels=['ㄱ','ㄴ','ㄷ'],numbers='①②③④⑤'
  const options=choices.split(' ')
  const format=letters=>[...letters].join(', ')
  const truth=labels.filter((_,i)=>checks[i][0]).join('')
  if(statements.length!==3||checks.length!==3||options.length!==5||new Set(options).size!==5||
      !options.includes(truth)||options.some(o=>!['ㄱ','ㄴ','ㄷ','ㄱㄴ','ㄱㄷ','ㄴㄷ','ㄱㄴㄷ'].includes(o)))throw Error(title)
  const example=revisit(refs,title,concept,problem+' 옳은 것만 고른 번호를 찾아보세요.',
    steps(...checks.map(([ok,why],i)=>'**'+labels[i]+' '+(ok?'○':'×')+'** '+why),
    '맞는 항목은 **'+format(truth)+'**이므로 이 예제에서는 **'+numbers[options.indexOf(truth)]+'**이에요.'),note,figure,slot)
  return {...example,choicePractice:{statements,options}}
}
