import { useState } from 'react';

const KEY = 'tonggwa.coach.v1';

function seen(uid: string) {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]).includes(uid);
  } catch {
    return false;
  }
}

/** 처음 학습 화면에 들어온 학생에게 한 번만 보여 주는 사용법. ‘알겠어요’를 누르면 이 기기에서 다시 뜨지 않는다. */
export function CoachTip({ uid, kind }: { uid: string; kind: 'read' | 'check' }) {
  const [hidden, setHidden] = useState(() => seen(uid));
  if (hidden) return null;
  const close = () => {
    try {
      const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];
      localStorage.setItem(KEY, JSON.stringify([...new Set([...list, uid])]));
    } catch {
      // 저장하지 못해도 이번 화면에서는 닫는다.
    }
    setHidden(true);
  };
  return (
    <aside className="coach-tip" aria-label="처음 사용하는 방법">
      <div>
        <strong>처음이군요! 이렇게 하면 돼요.</strong>
        <ul>
          {kind === 'check'
            ? <li>번호를 고르고 오른쪽 아래 <strong>확인</strong>을 누르면 바로 채점되고 해설이 열려요. 틀려도 괜찮아요.</li>
            : <li>화면을 읽고 오른쪽 아래 초록색 <strong>다음</strong> 버튼을 눌러요. 굵은 낱말은 누르면 뜻이 열려요.</li>}
          <li>위쪽 막대가 이 단계의 진행 정도예요. 막히면 <strong>도움 · 노트</strong>를 눌러요.</li>
          <li><strong>나가기</strong>를 눌러도 여기까지 저장돼요. 다음에는 시작 화면의 버튼이 이어서 할 곳으로 데려다줘요.</li>
        </ul>
      </div>
      <button className="btn" onClick={close}>알겠어요</button>
    </aside>
  );
}
