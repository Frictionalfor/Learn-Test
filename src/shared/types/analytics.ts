export interface WeakTopicItem {
  question: string
  correctAnswer: string
  userAnswer?: string
  explanation?: string
  difficulty: string
}

export interface WorkspaceAnalytics {
  workspaceId: string
  totalStudyTimeMinutes: number
  testsCompleted: number
  averageScorePercentage: number
  questionsAnswered: number
  flashcardsReviewed: number
  retentionRatePercentage: number
  accuracyByDifficulty: {
    easy: number
    medium: number
    hard: number
  }
  weakAreas: WeakTopicItem[]
}
