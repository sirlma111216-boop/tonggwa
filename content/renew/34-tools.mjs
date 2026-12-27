import { q } from './kit.mjs'

const groups = [
  ['ㄱ','ㄴ','ㄱㄷ','ㄴㄷ','ㄱㄴㄷ'],
  ['ㄱ','ㄷ','ㄱㄴ','ㄴㄷ','ㄱㄴㄷ'],
  ['ㄴ','ㄷ','ㄱㄴ','ㄱㄷ','ㄱㄴㄷ'],
  ['ㄱ','ㄴ','ㄷ','ㄱㄴ','ㄴㄷ'],
  ['ㄱ','ㄴ','ㄷ','ㄱㄴ','ㄱㄷ'],
]
export function review(ref, lead, statements, correct, variant, explanation, figure) {
  const opts = groups[variant]
  const index = opts.indexOf(correct)
  if (statements.length !== 3 || index === -1) throw Error('보기와 정답 확인 필요 ' + lead)
  const list = statements.map((v, i) => 'ㄱㄴㄷ'[i] + '. ' + v)
  const text = [lead, '**<보기>**', ...list, '이에 대한 설명으로 옳은 것만을 보기에서 있는 대로 고른 것은?'].join('\n\n')
  return q(ref, text, opts.map(v => [...v].join(', ')), index + 1, explanation, figure)
}

export const label = (x,y,v,c='#213f5d') => `<text x="${x}" y="${y}" text-anchor="middle" fill="${c}">${v}</text>`
export const path = (d,c='#36536e',width=2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${width}" stroke-linejoin="round"/>`
export const rect = (x,y,w,h,c='#e3f3f2',s='#327674') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="${s}" stroke-width="2"/>`
export const dot = (x,y,r,c='#137267') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
export const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('')
export function arrow(x,y,X,Y,c='#36536e') {
  const angle=Math.atan2(Y-y,X-x), dx=Math.cos(angle), dy=Math.sin(angle)
  return path(`M${x} ${y} L${X} ${Y} M${X-11*dx-5*dy} ${Y-11*dy+5*dx} L${X} ${Y} L${X-11*dx+5*dy} ${Y-11*dy-5*dx}`,c,3)
}
