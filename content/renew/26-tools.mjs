// 이 단원들에서 반복되는 보기, 개념도 기호와 범례
export function view(stem, a, b, c) {
  return [stem, '**〈보기〉**', 'ㄱ. ' + a, 'ㄴ. ' + b, 'ㄷ. ' + c,
    '이에 대한 설명으로 옳은 것만을 〈보기〉에서 있는 대로 고른 것은?'].join('\n\n')
}
export const blue = '#18649d'
export const red = '#af4625'
export const teal = '#09756c'
export const ink = '#283e54'
export const label = (x, y, s, color = ink) =>
  `<text x="${x}" y="${y}" text-anchor="middle" fill="${color}">${s}</text>`
export const line = (x1, y1, x2, y2, color = ink, dash = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2" ${dash ? 'stroke-dasharray="' + dash + '"' : ''}/>`
export const arrow = (x1, y1, x2, y2, color = ink) =>
  line(x1, y1, x2, y2, color) +
  `<path transform="translate(${x2} ${y2}) rotate(${Math.atan2(y2-y1, x2-x1)*180/Math.PI})" d="M1 0 L-12 -6 L-12 6 Z" fill="${color}"/>`
export const dot = (cx, cy, r = 6, color = ink) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`
export const box = (cx, cy, w, h, s, color = blue) =>
  `<rect x="${cx-w/2}" y="${cy-h/2}" width="${w}" height="${h}" rx="8" stroke="${color}" stroke-width="2" fill="#f4f9ff"/>` + label(cx,cy+6,s,color)
