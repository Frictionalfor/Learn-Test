export type SummaryType = 'short' | 'detailed' | 'exam' | 'key_concepts'
export type ExplainMode = 'simple' | 'deep' | 'examples'

export interface SummaryRequest {
  workspaceId: string
  sourceId?: string
  type: SummaryType
  modelId?: string
  saveToNotes?: boolean
}

export interface ExplainRequest {
  workspaceId: string
  concept: string
  mode: ExplainMode
  modelId?: string
}

export interface LearningResponse {
  title: string
  content: string
  noteId?: string
}
