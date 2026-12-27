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
import type {
  AnalyzeTroubleshootingCaseDTO,
  CreateTroubleshootingCaseDTO,
  TroubleshootingCase,
  UpdateTroubleshootingCaseDTO
} from './troubleshooting'
import type {
  NoteExportFormat,
  NoteExportResult,
  SyncMergeSummary,
  SyncMode,
  SyncPairingSession,
  SyncStatus
} from './sync'
import type { AppUpdateInfo } from './update'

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
  troubleshooting: {
    list: (workspaceId: string) => Promise<TroubleshootingCase[]>
    create: (dto: CreateTroubleshootingCaseDTO) => Promise<TroubleshootingCase>
    analyze: (id: string, dto: AnalyzeTroubleshootingCaseDTO) => Promise<TroubleshootingCase>
    update: (
      id: string,
      workspaceId: string,
      dto: UpdateTroubleshootingCaseDTO
    ) => Promise<TroubleshootingCase>
    delete: (id: string, workspaceId: string) => Promise<boolean>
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
    exportNote: (noteId: string, format: NoteExportFormat) => Promise<NoteExportResult>
    exportAllNotes: (workspaceId: string, format: NoteExportFormat) => Promise<NoteExportResult>
  }
  sync: {
    getStatus: () => Promise<SyncStatus>
    setMode: (mode: SyncMode) => Promise<SyncStatus>
    startPairing: () => Promise<SyncPairingSession>
    pairWithPeer: (
      pairingUri: string,
      otp: string,
      workspaceId: string
    ) => Promise<{ status: SyncStatus; summary: SyncMergeSummary | null; queued: boolean }>
    syncNow: (
      peerId: string,
      workspaceId: string
    ) => Promise<{ status: SyncStatus; summary: SyncMergeSummary | null; queued: boolean }>
    approvePending: (
      requestId: string,
      workspaceId: string
    ) => Promise<{ status: SyncStatus; summary: SyncMergeSummary }>
    rejectPending: (requestId: string) => Promise<SyncStatus>
    removePeer: (peerId: string) => Promise<SyncStatus>
  }
  system: {
    getAppInfo: () => Promise<{ version: string; platform: string }>
    checkForUpdates: (ignoreDismissed?: boolean) => Promise<AppUpdateInfo>
    dismissUpdate: (version: string) => Promise<void>
    openReleaseUrl: (url: string) => Promise<boolean>
  }
}

declare global {
  interface Window {
    learnTest: LearnTestAPI
  }
}
