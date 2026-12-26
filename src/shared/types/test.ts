export type QuestionType = 'mcq' | 'true_false' | 'short_answer'

export interface Question {
  id: string
  testId: string
  type: QuestionType
  question: string
  options: string[]
  correctAnswer: string
  explanation?: string
  difficulty: 'easy' | 'medium' | 'hard'
  createdAt: string
}

export interface Answer {
  id: string
  questionId: string
  userAnswer: string
  isCorrect: boolean
  responseTimeMs?: number
  answeredAt: string
}

export interface Test {
  id: string
  workspaceId: string
  title: string
  questionCount: number
  difficulty?: 'easy' | 'medium' | 'hard' | string
  timeLimitSeconds?: number | null
  createdAt: string
  completedAt?: string | null
  score?: number | null
  percentage?: number | null
  requestedQuestionCount?: number
  generationWarning?: string
}

export interface GenerateTestDTO {
  workspaceId: string
  title?: string
  topic?: string
  sourceIds?: string[]
  questionCount: number
  difficulty: 'easy' | 'medium' | 'hard'
  types?: QuestionType[]
  timeLimitSeconds?: number
  modelId?: string
}

export interface SubmitTestDTO {
  testId: string
  answers: {
    questionId: string
    userAnswer: string
    responseTimeMs?: number
  }[]
}

export interface TestResult {
  test: Test
  questions: Question[]
  answers: Answer[]
  score: number
  totalCount: number
  correctCount: number
  percentage: number
  passed: boolean
  summary: string
}
