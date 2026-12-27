import { contextBridge, ipcRenderer } from 'electron'
import type { LearnTestAPI } from '@shared/types/ipc'
import type {
  CreateWorkspaceDTO,
  UpdateWorkspaceDTO,
  WorkspaceModelSettings
} from '@shared/types/workspace'
import type { ImportSourceDTO } from '@shared/types/source'
import type {
  ConfigureProviderDTO,
  SaveCredentialDTO
} from '@shared/types/provider'
import type { ChatRequest, ChatChunk } from '@shared/types/chat'
import type { GenerateTestDTO, SubmitTestDTO } from '@shared/types/test'
import type {
  CreateFlashcardDTO,
  GenerateFlashcardsDTO,
  ReviewFlashcardDTO
} from '@shared/types/flashcard'
import type { CreateNoteDTO, UpdateNoteDTO } from '@shared/types/note'
import type { SummaryRequest, ExplainRequest } from '@shared/types/learning'
import type {
  AnalyzeTroubleshootingCaseDTO,
  CreateTroubleshootingCaseDTO,
  UpdateTroubleshootingCaseDTO
} from '@shared/types/troubleshooting'
import type { NoteExportFormat, SyncMode } from '@shared/types/sync'

const api: LearnTestAPI = {
  workspace: {
    list: () => ipcRenderer.invoke('workspace:list'),
    listArchived: () => ipcRenderer.invoke('workspace:listArchived'),
    get: (id: string) => ipcRenderer.invoke('workspace:get', id),
    create: (dto: CreateWorkspaceDTO) => ipcRenderer.invoke('workspace:create', dto),
    update: (id: string, dto: UpdateWorkspaceDTO) =>
      ipcRenderer.invoke('workspace:update', id, dto),
    archive: (id: string) => ipcRenderer.invoke('workspace:archive', id),
    restore: (id: string) => ipcRenderer.invoke('workspace:restore', id),
    delete: (id: string) => ipcRenderer.invoke('workspace:delete', id),
    stats: (id: string) => ipcRenderer.invoke('workspace:stats', id),
    getSettings: (id: string) => ipcRenderer.invoke('workspace:getSettings', id),
    updateSettings: (settings: WorkspaceModelSettings) =>
      ipcRenderer.invoke('workspace:updateSettings', settings)
  },
  sources: {
    list: (workspaceId: string) => ipcRenderer.invoke('source:list', workspaceId),
    get: (id: string) => ipcRenderer.invoke('source:get', id),
    selectFile: () => ipcRenderer.invoke('source:selectFile'),
    import: (dto: ImportSourceDTO) => ipcRenderer.invoke('source:import', dto),
    reindex: (id: string) => ipcRenderer.invoke('source:reindex', id),
    delete: (id: string) => ipcRenderer.invoke('source:delete', id)
  },
  ai: {
    listProviders: () => ipcRenderer.invoke('ai:listProviders'),
    configureProvider: (dto: ConfigureProviderDTO) =>
      ipcRenderer.invoke('ai:configureProvider', dto),
    testConnection: (providerId: string) =>
      ipcRenderer.invoke('ai:testConnection', providerId),
    listModels: (providerId?: string) =>
      ipcRenderer.invoke('ai:listModels', providerId),
    detectLocalModels: () => ipcRenderer.invoke('ai:detectLocalModels'),
    listCredentials: (providerId: string) =>
      ipcRenderer.invoke('ai:listCredentials', providerId),
    saveCredential: (dto: SaveCredentialDTO) =>
      ipcRenderer.invoke('ai:saveCredential', dto),
    deleteCredential: (id: string) =>
      ipcRenderer.invoke('ai:deleteCredential', id),
    getPrivacyMode: () => ipcRenderer.invoke('ai:getPrivacyMode'),
    setPrivacyMode: (enabled: boolean) =>
      ipcRenderer.invoke('ai:setPrivacyMode', enabled)
  },
  chat: {
    listConversations: (workspaceId: string) =>
      ipcRenderer.invoke('chat:listConversations', workspaceId),
    createConversation: (workspaceId: string, title?: string) =>
      ipcRenderer.invoke('chat:createConversation', workspaceId, title),
    deleteConversation: (id: string) =>
      ipcRenderer.invoke('chat:deleteConversation', id),
    listMessages: (conversationId: string) =>
      ipcRenderer.invoke('chat:listMessages', conversationId),
    sendMessage: (request: ChatRequest) =>
      ipcRenderer.invoke('chat:sendMessage', request),
    streamMessage: (
      request: ChatRequest,
      onChunk: (chunk: ChatChunk) => void
    ) => {
      const requestId = Math.random().toString(36).substring(2, 12)
      const channel = `chat:streamChunk:${requestId}`

      const listener = (_event: Electron.IpcRendererEvent, chunk: ChatChunk): void => {
        onChunk(chunk)
      }

      ipcRenderer.on(channel, listener)
      ipcRenderer.send('chat:streamMessage', { requestId, request })

      return () => {
        ipcRenderer.removeListener(channel, listener)
      }
    },
    stopStream: (requestId: string) => ipcRenderer.invoke('chat:stopStream', requestId)
  },
  troubleshooting: {
    list: (workspaceId: string) =>
      ipcRenderer.invoke('troubleshooting:list', workspaceId),
    create: (dto: CreateTroubleshootingCaseDTO) =>
      ipcRenderer.invoke('troubleshooting:create', dto),
    analyze: (id: string, dto: AnalyzeTroubleshootingCaseDTO) =>
      ipcRenderer.invoke('troubleshooting:analyze', id, dto),
    update: (id: string, workspaceId: string, dto: UpdateTroubleshootingCaseDTO) =>
      ipcRenderer.invoke('troubleshooting:update', id, workspaceId, dto),
    delete: (id: string, workspaceId: string) =>
      ipcRenderer.invoke('troubleshooting:delete', id, workspaceId)
  },
  tests: {
    list: (workspaceId: string) => ipcRenderer.invoke('tests:list', workspaceId),
    get: (testId: string) => ipcRenderer.invoke('tests:get', testId),
    generate: (dto: GenerateTestDTO) => ipcRenderer.invoke('tests:generate', dto),
    submit: (dto: SubmitTestDTO) => ipcRenderer.invoke('tests:submit', dto),
    delete: (testId: string) => ipcRenderer.invoke('tests:delete', testId)
  },
  flashcards: {
    list: (workspaceId: string) =>
      ipcRenderer.invoke('flashcards:list', workspaceId),
    create: (dto: CreateFlashcardDTO) =>
      ipcRenderer.invoke('flashcards:create', dto),
    generate: (dto: GenerateFlashcardsDTO) =>
      ipcRenderer.invoke('flashcards:generate', dto),
    review: (dto: ReviewFlashcardDTO) =>
      ipcRenderer.invoke('flashcards:review', dto),
    delete: (id: string) => ipcRenderer.invoke('flashcards:delete', id)
  },
  notes: {
    list: (workspaceId: string) => ipcRenderer.invoke('notes:list', workspaceId),
    create: (dto: CreateNoteDTO) => ipcRenderer.invoke('notes:create', dto),
    update: (id: string, dto: UpdateNoteDTO) =>
      ipcRenderer.invoke('notes:update', id, dto),
    delete: (id: string) => ipcRenderer.invoke('notes:delete', id)
  },
  learning: {
    generateSummary: (req: SummaryRequest) => ipcRenderer.invoke('learning:generateSummary', req),
    explainConcept: (req: ExplainRequest) => ipcRenderer.invoke('learning:explainConcept', req)
  },
  analytics: {
    getWorkspaceAnalytics: (workspaceId: string) =>
      ipcRenderer.invoke('analytics:getWorkspaceAnalytics', workspaceId),
    recordSession: (workspaceId: string, durationSeconds: number) =>
      ipcRenderer.invoke('analytics:recordSession', workspaceId, durationSeconds)
  },
  search: {
    globalSearch: (workspaceId: string, query: string) =>
      ipcRenderer.invoke('search:globalSearch', workspaceId, query)
  },
  export: {
    exportWorkspace: (workspaceId: string) =>
      ipcRenderer.invoke('export:exportWorkspace', workspaceId),
    exportNotesMarkdown: (workspaceId: string) =>
      ipcRenderer.invoke('export:exportNotesMarkdown', workspaceId),
    exportNote: (noteId: string, format: NoteExportFormat) =>
      ipcRenderer.invoke('export:exportNote', noteId, format),
    exportAllNotes: (workspaceId: string, format: NoteExportFormat) =>
      ipcRenderer.invoke('export:exportAllNotes', workspaceId, format)
  },
  sync: {
    getStatus: () => ipcRenderer.invoke('sync:getStatus'),
    setMode: (mode: SyncMode) => ipcRenderer.invoke('sync:setMode', mode),
    startPairing: () => ipcRenderer.invoke('sync:startPairing'),
    pairWithPeer: (pairingUri: string, otp: string, workspaceId: string) =>
      ipcRenderer.invoke('sync:pairWithPeer', pairingUri, otp, workspaceId),
    syncNow: (peerId: string, workspaceId: string) =>
      ipcRenderer.invoke('sync:syncNow', peerId, workspaceId),
    approvePending: (requestId: string, workspaceId: string) =>
      ipcRenderer.invoke('sync:approvePending', requestId, workspaceId),
    rejectPending: (requestId: string) => ipcRenderer.invoke('sync:rejectPending', requestId),
    removePeer: (peerId: string) => ipcRenderer.invoke('sync:removePeer', peerId)
  },
  system: {
    getAppInfo: () => ipcRenderer.invoke('system:getAppInfo'),
    checkForUpdates: (ignoreDismissed = false) =>
      ipcRenderer.invoke('system:checkForUpdates', ignoreDismissed),
    dismissUpdate: (version: string) =>
      ipcRenderer.invoke('system:dismissUpdate', version),
    openReleaseUrl: (url: string) =>
      ipcRenderer.invoke('system:openReleaseUrl', url)
  }
}

// Expose safe API to React Renderer
contextBridge.exposeInMainWorld('learnTest', api)
