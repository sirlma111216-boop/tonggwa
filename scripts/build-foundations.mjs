import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import base from '../content/bridges/middle-base.mjs'
import core from '../content/bridges/middle-core.mjs'
import recent from '../content/bridges/middle-recent.mjs'
import legacy from '../content/bridges/legacy.mjs'

export function buildFoundations(out) {
  const rounds = JSON.parse(readFileSync(new URL('../content/ebsi/rounds.json',import.meta.url)))
  const texts = new Map()
  for (const group of [base, core, recent, legacy]) {
    for (const [key, text] of Object.entries(group)) {
      if (texts.has(key) || typeof text !== 'string' || !text.trim()) throw Error('복습 자료 확인 '+key)
      texts.set(key,text)
    }
  }
  const target = path.join(out,'foundations')
  mkdirSync(target,{recursive:true})
  for (const {code,questions} of rounds) {
    const notes = {}
    questions.forEach((q,i) => {
      if (!['middle','extra'].includes(q[4])) return
      const key = code+'/'+(i+1)
      if (!texts.has(key)) throw Error('선개념 누락 '+key)
      notes[i+1] = texts.get(key)
      texts.delete(key)
    })
    if (Object.keys(notes).length) writeFileSync(path.join(target,code+'.json'),JSON.stringify(notes))
  }
  if (texts.size) throw Error('기출 번호 확인 '+[...texts.keys()].join(', '))
}
