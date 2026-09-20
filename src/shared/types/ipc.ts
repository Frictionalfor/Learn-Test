import type {
  Workspace,
  WorkspaceStats,
  WorkspaceModelSettings,
  CreateWorkspaceDTO,
  UpdateWorkspaceDTO
} from './workspace'
import type { Source, ImportSourceDTO } from './source'
import type {
  Provider,
  Model,
  Credential,
  ConnectionResult,
  SaveCredentialDTO,
  ConfigureProviderDTO
} from './provider'
import type {
  Conversation,
  Message,
  ChatRequest,
  ChatResponse,
  ChatChunk
} from './chat'
import type {
  Test,
  Question,
  GenerateTestDTO,
  SubmitTestDTO,
  TestResult
} from './test'
import type {
  Flashcard,
  CreateFlashcardDTO,
  GenerateFlashcardsDTO,
  ReviewFlashcardDTO
} from './flashcard'
import type { Note, CreateNoteDTO, UpdateNoteDTO } from './note'
import type {
  SummaryRequest,
  ExplainRequest,
  LearningResponse
} from './learning'
import type { WorkspaceAnalytics } from './analytics'
import type { SearchResultItem } from './search'

export interface FileSelectionResult {
  canceled: boolean
  filePath?: string
  fileName?: string
  fileSize?: number
  mimeType?: string
}

export interface LearnTestAPI {
  workspace: {
    list: () => Promise<Workspace[]>
    listArchived: () => Promise<Workspace[]>
    get: (id: string) => Promise<Workspace | null>
    create: (dto: CreateWorkspaceDTO) => Promise<Workspace>
    update: (id: string, dto: UpdateWorkspaceDTO) => Promise<Workspace>
    archive: (id: string) => Promise<Workspace>
    restore: (id: string) => Promise<Workspace>
    delete: (id: string) => Promise<boolean>
    stats: (id: string) => Promise<WorkspaceStats>
    getSettings: (id: string) => Promise<WorkspaceModelSettings | null>
    updateSettings: (settings: WorkspaceModelSettings) => Promise<WorkspaceModelSettings>
  }
  sources: {
    list: (workspaceId: string) => Promise<Source[]>
    get: (id: string) => Promise<Source | null>
    selectFile: () => Promise<FileSelectionResult>
    import: (dto: ImportSourceDTO) => Promise<Source>
    reindex: (id: string) => Promise<Source>
    delete: (id: string) => Promise<boolean>
  }
  ai: {
    listProviders: () => Promise<Provider[]>
    configureProvider: (dto: ConfigureProviderDTO) => Promise<Provider>
    testConnection: (providerId: string) => Promise<ConnectionResult>
    listModels: (providerId?: string) => Promise<Model[]>
    detectLocalModels: () => Promise<Model[]>
    listCredentials: (providerId: string) => Promise<Credential[]>
    saveCredential: (dto: SaveCredentialDTO) => Promise<Credential>
    deleteCredential: (id: string) => Promise<boolean>
    getPrivacyMode: () => Promise<boolean>
    setPrivacyMode: (enabled: boolean) => Promise<boolean>
  }
  chat: {
    listConversations: (workspaceId: string) => Promise<Conversation[]>
    createConversation: (workspaceId: string, title?: string) => Promise<Conversation>
    deleteConversation: (conversationId: string) => Promise<boolean>
    listMessages: (conversationId: string) => Promise<Message[]>
    sendMessage: (request: ChatRequest) => Promise<ChatResponse>
    streamMessage: (
      request: ChatRequest,
      onChunk: (chunk: ChatChunk) => void
    ) => () => void // Returns cleanup/unsubscribe function
    stopStream: (requestId: string) => Promise<void>
  }
  tests: {
    list: (workspaceId: string) => Promise<Test[]>
    get: (testId: string) => Promise<{ test: Test; questions: Question[] } | null>
    generate: (dto: GenerateTestDTO) => Promise<Test>
    submit: (dto: SubmitTestDTO) => Promise<TestResult>
    delete: (testId: string) => Promise<boolean>
  }
  flashcards: {
    list: (workspaceId: string) => Promise<Flashcard[]>
    create: (dto: CreateFlashcardDTO) => Promise<Flashcard>
    generate: (dto: GenerateFlashcardsDTO) => Promise<Flashcard[]>
    review: (dto: ReviewFlashcardDTO) => Promise<Flashcard>
    delete: (id: string) => Promise<boolean>
  }
  notes: {
    list: (workspaceId: string) => Promise<Note[]>
    create: (dto: CreateNoteDTO) => Promise<Note>
    update: (id: string, dto: UpdateNoteDTO) => Promise<Note>
    delete: (id: string) => Promise<boolean>
  }
  learning: {
    generateSummary: (req: SummaryRequest) => Promise<LearningResponse>
    explainConcept: (req: ExplainRequest) => Promise<LearningResponse>
  }
  analytics: {
    getWorkspaceAnalytics: (workspaceId: string) => Promise<WorkspaceAnalytics>
    recordSession: (workspaceId: string, durationSeconds: number) => Promise<void>
  }
  search: {
    globalSearch: (workspaceId: string, query: string) => Promise<SearchResultItem[]>
  }
  export: {
    exportWorkspace: (workspaceId: string) => Promise<{ json: string; filename: string }>
    exportNotesMarkdown: (workspaceId: string) => Promise<{ markdown: string; filename: string }>
  }
  system: {
    getAppInfo: () => Promise<{ version: string; platform: string }>
  }
}

declare global {
  interface Window {
    learnTest: LearnTestAPI
  }
}
