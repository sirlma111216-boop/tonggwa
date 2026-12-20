import type {AuthUser} from './types'

// 이전에 로그인한 브라우저라면 그 학생의 학습 기록 키를 유지한다.
function student():AuthUser{
  let uid='student-local-001'
  try{
    const old=JSON.parse(localStorage.getItem('tonggwa.session.v1')??'null')
    if(old?.uid)uid=old.uid
    else if(!localStorage.getItem('tonggwa.progress.v1.'+uid)&&localStorage.getItem('tonggwa.progress.v1.student-local-002'))uid='student-local-002'
  }catch{ /* 비공개 브라우저에서는 기본 학생으로 시작 */ }
  return {uid,displayName:'학생',email:'',provider:'local'}
}
const current=student()
export const useAuthUser=()=>current
export type {AuthUser} from './types'
