export interface Workspace {
  id: string
  name: string
  description?: string | null
  icon?: string | null
  color?: string | null
  createdAt: string
  updatedAt: string
  archivedAt?: string | null
}

export interface WorkspaceStats {
  sourceCount: number
  conversationCount: number
  messageCount: number
  testCount: number
  flashcardCount: number
  noteCount: number
}

export interface WorkspaceModelSettings {
  workspaceId: string
  chatModelId?: string | null
  summaryModelId?: string | null
  quizModelId?: string | null
  embeddingModelId?: string | null
  updatedAt: string
}

export interface CreateWorkspaceDTO {
  name: string
  description?: string
  icon?: string
  color?: string
}

export interface UpdateWorkspaceDTO {
  name?: string
  description?: string
  icon?: string
  color?: string
}
