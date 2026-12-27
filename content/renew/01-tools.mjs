import { q, table } from './kit.mjs'

// 보기의 조합은 시험지처럼 짧은 것부터 나열하고 채점 번호는 참인 진술에서 구한다.
const options = [
  ['ㄱ','ㄴ','ㄱ, ㄷ','ㄴ, ㄷ','ㄱ, ㄴ, ㄷ'],
  ['ㄴ','ㄷ','ㄱ, ㄴ','ㄱ, ㄷ','ㄱ, ㄴ, ㄷ'],
  ['ㄱ','ㄷ','ㄱ, ㄴ','ㄴ, ㄷ','ㄱ, ㄴ, ㄷ'],
  ['ㄱ','ㄴ','ㄷ','ㄱ, ㄴ','ㄱ, ㄷ'],
]
export function check(ref, lead, lines, truth, why, figure, variant = 0) {
  const choices = options[variant]
  const answer = choices.indexOf([...truth].join(', ')) + 1
  if (!answer || lines.length !== 3) throw new Error('보기 조합을 확인하세요. ' + lead)
  const list = lines.map((line, i) => 'ㄱㄴㄷ'[i] + '. ' + line)
  const prompt = [lead, '**<보기>**', ...list, '이에 대한 설명으로 옳은 것만을 보기에서 있는 대로 고른 것은?'].join('\n\n')
  return q(ref, prompt, [...choices], answer, why, figure)
}
export const data = (head, rows) => '\n\n' + table(head, rows)
export const ink = '#284565'
export const teal = '#087669'
export const amber = '#ab521b'
export const label = (x,y,value,fill = ink) => '<text x="'+x+'" y="'+y+'" fill="'+fill+'" text-anchor="middle">'+value+'</text>'
export const path = (d, stroke = ink, width = 2) => '<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'"/>'
export const dot = (x,y,r,fill = teal,stroke = 'none') => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"/>'
export const box = (x,y,w,h,fill = '#e6f5f1',stroke = teal) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="5" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"/>'
export const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('')
