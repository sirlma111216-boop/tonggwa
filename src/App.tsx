import { useEffect, useState } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { Teacher } from './features/account/Teacher';
import { EbsiIndex, EbsiQuestion } from './features/exams/EbsiPages';
import { PracticePage } from './features/exams/Practice';
import { ExamPage, ExamsPage } from './features/exams/ExamsPage';
import { GoePage } from './features/exams/GoePage';
import { MarchPage } from './features/march/MarchPage';
import { LearnPage } from './features/learn/LearnPage';
import { WorkbookPage } from './features/learn/WorkbookPage';
import { RecordPage } from './features/record/RecordPage';
import { SemesterPage } from './features/start/SemesterPage';
import { StartPage } from './features/start/StartPage';
import { UnitsPage } from './features/start/UnitsPage';
import { useAuthUser } from './services/auth';
import { progress } from './services/progress/store';

function StudentWorkspace() {
  const user = useAuthUser();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    setReady(false);
    progress.open(user.uid).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [user]);
  if (!ready) return <div className="center-msg">학습 기록을 불러오는 중이에요…</div>;
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/teacher" element={<Teacher />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<StudentWorkspace />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<StartPage />} />
          <Route path="/start/semester" element={<SemesterPage />} />
          <Route path="/start/units/:semester" element={<UnitsPage />} />
          <Route path="/learn/:unitId" element={<LearnPage />} />
          <Route path="/workbook/:unitId" element={<WorkbookPage />} />
          <Route path="/learn/:unitId/:stageKey" element={<LearnPage />} />
          <Route path="/exams/practice/:topic/:num" element={<PracticePage />} />
          <Route path="/exams" element={<ExamsPage />} />
          <Route path="/goe" element={<GoePage />} />
          <Route path="/march" element={<MarchPage />} />
          <Route path="/exams/ebsi" element={<EbsiIndex />} />
          <Route path="/exams/ebsi/:code/:num" element={<EbsiQuestion />} />
          <Route path="/exams/:kiceId" element={<ExamPage />} />
          <Route path="/record" element={<RecordPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
