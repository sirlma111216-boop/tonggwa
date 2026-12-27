export type StageKey =
  | 'prerequisite'
  | 'concept'
  | 'concept_check'
  | 'advanced'
  | 'advanced_check'
  | 'strategy'
  | 'exam_check';

export type StageKind = 'read' | 'check';

export interface StageMeta {
  key: StageKey;
  label: string;
  kind: StageKind;
}

export interface ManifestUnit {
  id: string;
  code: string;
  /** 영역 안에서의 소단원 번호 (보충 묶음은 null) */
  no: number | null;
  title: string;
  goal: string;
  questionCount: number;
  extra: boolean;
  stageCount: number;
}

export interface ManifestChapter {
  id: string;
  title: string;
  semester: 1 | 2;
  extra: boolean;
  intro: string;
  units: ManifestUnit[];
}

export interface ManifestSemester {
  id: 1 | 2;
  title: string;
  chapters: ManifestChapter[];
}

export interface AssessmentRevision {
  id: string;
  revision: string;
  stage: StageKey;
  step: number;
}

export interface Manifest {
  revisions?: Record<string, AssessmentRevision[]>;
  contentVersion: string;
  sourceDate: string;
  generatedAt: string;
  stageOrder: StageMeta[];
  semesters: ManifestSemester[];
  stats: { standards: number; units: number; questions: number; kiceQuestions: number; images: number };
}

export interface Activity {
  id?: string;
  widget: string;
  title: string;
  intro?: string;
  auto?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  props: any;
}

export interface LessonVideo {
  title: string;
  duration: string;
  brief: string;
  scenes: string[];
  checkQuestion: string;
  avoid: string[];
  /** 제작이 끝난 자체 영상의 주소. 미지정 시 재생 버튼을 만들지 않는다. */
  src?: string;
  sources: { label: string; url: string; kind: 'article' | 'video' | 'interactive'; note: string }[];
}

export interface PilotLessonPlan {
  id: string;
  displayTitle?: string;
  mode: 'observe' | 'investigate' | 'compare' | 'explain' | 'apply' | 'connect';
  prompt: string;
  goal: string;
  terms: string[];
  notebookId?: string;
  video: LessonVideo;
}

export interface NotebookSheet {
  id: string;
  title: string;
  goal: string;
  layout: 'sequence' | 'compare' | 'causal' | 'data';
  sections: { label: string; prompt: string }[];
  criteria: string[];
  model: string;
  modelSections?: { label: string; content: string }[];
}

export interface TransferQuestion {
  id: string;
  prompt: string;
  options: { text: string; feedback: string }[];
  correctIndex: number;
  explanation: string;
}

/** 한 화면에 해당하는 학습 단위 */
export type Step =
  | { type: 'concept'; title: string; md: string; part?: number; parts?: number; activities?: Activity[]; lesson?: PilotLessonPlan }
  | { type: 'remediation'; title: string; md: string; part?: number; parts?: number; activities?: Activity[]; lesson?: PilotLessonPlan }
  | { type: 'question'; id: string };

export interface GlossaryEntry {
  term: string;
  definition?: string;
  definedAt?: { stageKey: StageKey; step: number; title: string };
  mentions: { stageKey: StageKey; step: number; title: string; sentence: string }[];
}

export interface Stage extends StageMeta {
  steps: Step[];
  questionIds: string[];
}

export interface QuestionMedia {
  panels?: { label: string; description: string }[];
  src: string;
  alt: string;
  caption: string;
}

export interface Question {
  revision?: string;
  relatedExam?: string;
  id: string;
  label?: string;
  kind: 'choice' | 'short';
  prompt: string;
  choices?: string[];
  /** 문항의 관측 대상이나 입자 상태를 보여 주는 학습용 삽화. */
  media?: QuestionMedia[];
}

export interface StudyExample {
  practiceTopic?: string;
  choicePractice?: {statements: string[]; options: string[]};
  focusExams?: string[];
  examTopics?: string[];
  stage: 'concept' | 'advanced';
  questionIds: string[];
  title: string;
  concept: string;
  problem: string;
  solution: string;
  check: string;
  image?: { src: string; caption: string };
  relatedExam?: string;
}

export interface Unit {
  examples?: StudyExample[];
  examExtras?: StudyExample[];
  foundations?: {title: string; text: string; refs: string[]}[];
  conceptJourney?: ConceptJourney;
  pilot?: boolean;
  theme?: { eyebrow: string; mission: string; accent: string };
  notebooks?: NotebookSheet[];
  review?: TransferQuestion[];
  id: string;
  code: string;
  no: number | null;
  title: string;
  goal: string;
  chapter: { id: string; title: string };
  semester: 1 | 2;
  extra: boolean;
  sourceFile: string;
  stages: Stage[];
  questions: Record<string, Question>;
  prerequisite: { topic: string; middleUnits: string[]; summary: string; boundary: string } | null;
  glossary: Record<string, GlossaryEntry>;
  glossaryExtra: Record<string, string>;
  links: Record<string, { label: string; url: string }[]>;
  answerNotes: string;
  chapterOutro?: string;
  /** 이 단원의 성취기준과 연결된 평가원 공식 예시 문항 (수능대비 전략에서 보여 준다) */
  kiceRefs?: { id: string; year: number; number: number; title: string; topic: string; image: string }[];
  /** 이 단원의 성취기준이 들어간 경기도교육청 예시 문항 (원문은 외부 PDF) */
  goeRefs?: { id: string; number: number; title: string; pdfPage: number }[];
}

export interface ConceptScene {
  id: string;
  chapter: string;
  kind: 'prism' | 'wave' | 'sources' | 'axes' | 'match' | 'inference' | 'atom' | 'cooling' | 'timeline' | 'ratio' | 'origins' | 'transfer';
  title: string;
  intro: string;
  instruction: string;
  terms: { term: string; meaning: string }[];
  question: {
    prompt: string;
    options: { id: string; text: string; feedback: string }[];
    answer: string;
    explanation: string;
  };
  takeaway: string;
  notebookId?: string;
  videoLessonId?: string;
  /** 이 장면의 관찰 대상과 확인 질문에 맞춘 영상 제작 지침. */
  video?: LessonVideo;
}

export interface ConceptJourney {
  revision: string;
  title: string;
  scenes: ConceptScene[];
}

export interface Answer {
  key: string;
  explanation: string;
  choiceIndex?: number;
}

export type AnswerSet = Record<string, Answer>;

export interface KiceItem {
  id: string;
  year: number;
  number: number;
  image: string | null;
  pdfPage: number | null;
  sharedPage: boolean;
  topic: string;
  title: string;
}

export interface KiceIndex {
  intro: string;
  items: KiceItem[];
}

/** 경기도교육청 평가문항 예시 자료집 문항. 원문은 싣지 않고 분류·자체 요약·원문 쪽 번호만 둔다. */
export interface GoeItem {
  id: string;
  number: number;
  pdfPage: number;
  codes: string[];
  contentElements: string[];
  behavior: string;
  title: string;
  dataForm: string;
  askForm: string;
  summary: string;
  keyConcepts: string[];
  tip: string;
  units: { code: string; id?: string; title?: string; chapter?: string }[];
}

export interface GoeIndex {
  source: { title: string; publisher: string; published: string; itemCount: number; url?: string };
  items: GoeItem[];
}

export interface KiceSolution {
  key: string;
  choiceIndex: number;
  startMd: string;
  md: string;
}
