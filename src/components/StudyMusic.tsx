import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import './StudyMusic.css';

const TRACKS = [
  { title: '고요한 오후', src: '/music/quiet-afternoon.mp3', description: '부드러운 피아노' },
  { title: '잔잔한 온기', src: '/music/gentle-warmth.mp3', description: '잔잔한 앰비언트' },
];

export function StudyMusic() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const audio = useRef<HTMLAudioElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const inLesson = /^\/learn\/[^/]+\/(?!done$)[^/]+/.test(pathname);

  useEffect(() => {
    const player = audio.current;
    if (player) player.volume = 0.2;
    return () => { player?.pause(); };
  }, []);

  async function play(index: number) {
    const player = audio.current;
    if (!player) return;
    setError('');
    if (index !== selected || !player.getAttribute('src')) {
      player.src = TRACKS[index].src;
      setSelected(index);
    }
    try { await player.play(); }
    catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError('음악을 재생하지 못했어요. 연결을 확인하고 재생을 다시 눌러 주세요.');
    }
  }

  function close() { setOpen(false); toggle.current?.focus(); }

  return <aside className={`study-music ${inLesson ? 'study-music-lesson' : ''}`} aria-label="학습 음악"
    onKeyDown={e => { if (e.key === 'Escape' && open) { e.stopPropagation(); close(); } }}>
    <section id="study-music-playlist" className="study-music-panel" aria-labelledby="study-music-title" hidden={!open}>
      <div className="study-music-heading"><h2 id="study-music-title">학습 음악</h2><button type="button" className="btn btn-text" onClick={close} aria-label="플레이리스트 닫기">닫기</button></div>
      <p className="small muted">듣고 싶은 곡의 재생 버튼을 눌러 주세요.</p>
      <ul className="study-music-tracks">
        {TRACKS.map((track, index) => <li key={track.src} className={selected === index && playing ? 'is-playing' : ''}>
          <div><strong>{track.title}</strong><span>{track.description}</span></div>
          <button type="button" className="btn" aria-label={`${track.title} ${selected === index && playing ? '일시정지' : '재생'}`}
            onClick={() => selected === index && playing ? audio.current?.pause() : void play(index)}>
            {selected === index && playing ? '일시정지' : '재생'}
          </button>
        </li>)}
      </ul>
      <p className="small" aria-live="polite">{playing ? '재생 중' : '선택한 곡'} · {TRACKS[selected].title}</p>
      <audio ref={audio} controls preload="none" aria-label="학습 음악 재생 및 음량 조절"
        onPlay={() => { setPlaying(true); setError(''); }} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onError={() => { setPlaying(false); setError('음악 파일을 불러오지 못했어요. 재생을 다시 눌러 주세요.'); }} />
      {error && <p role="alert" className="study-music-error">{error}</p>}
      <p className="small muted">자동 재생·자동 다음 곡 없음<br/>창을 닫아도 직접 재생한 음악은 계속 들을 수 있어요.</p>
    </section>
    <div className="study-music-dock">
      <button type="button" className="btn study-music-toggle" ref={toggle} aria-controls="study-music-playlist" aria-expanded={open}
        onClick={() => setOpen(v => !v)}>{playing ? '♫ 음악 재생 중' : '♫ 플레이리스트'}</button>
      {playing && <button type="button" className="btn" aria-label="음악 일시정지" onClick={() => audio.current?.pause()}>Ⅱ 멈춤</button>}
    </div>
  </aside>;
}
