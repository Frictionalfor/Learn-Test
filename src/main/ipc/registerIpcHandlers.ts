import { ipcMain, dialog, BrowserWindow } from 'electron'
import type { WorkspaceService } from '../services/WorkspaceService'
import type { SourceService } from '../services/SourceService'
import type { ChatService } from '../services/ChatService'
import type { TestService } from '../services/TestService'
import type { FlashcardService } from '../services/FlashcardService'
import type { NoteService } from '../services/NoteService'
import type { AIService } from '../services/AIService'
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
import type { ChatRequest } from '@shared/types/chat'
import type { GenerateTestDTO, SubmitTestDTO } from '@shared/types/test'
import type {
  CreateFlashcardDTO,
  GenerateFlashcardsDTO,
  ReviewFlashcardDTO
} from '@shared/types/flashcard'
import type { CreateNoteDTO, UpdateNoteDTO } from '@shared/types/note'
import path from 'path'

export interface AppServices {
  workspace: WorkspaceService
  source: SourceService
  chat: ChatService
  test: TestService
  flashcard: FlashcardService
  note: NoteService
  ai: AIService
}

export function registerIpcHandlers(services: AppServices): void {
  // --- Workspace Handlers ---
  ipcMain.handle('workspace:list', async () => {
    return services.workspace.list()
  })

  ipcMain.handle('workspace:get', async (_event, id: string) => {
    return services.workspace.get(id)
  })

  ipcMain.handle('workspace:create', async (_event, dto: CreateWorkspaceDTO) => {
    return services.workspace.create(dto)
  })

  ipcMain.handle(
    'workspace:update',
    async (_event, id: string, dto: UpdateWorkspaceDTO) => {
      return services.workspace.update(id, dto)
    }
  )

  ipcMain.handle('workspace:delete', async (_event, id: string) => {
    return services.workspace.delete(id)
  })

  ipcMain.handle('workspace:stats', async (_event, id: string) => {
    return services.workspace.getStats(id)
  })

  ipcMain.handle('workspace:getSettings', async (_event, id: string) => {
    return services.workspace.getModelSettings(id)
  })

  ipcMain.handle(
    'workspace:updateSettings',
    async (_event, settings: WorkspaceModelSettings) => {
      return services.workspace.updateModelSettings(settings)
    }
  )

  // --- Source Handlers ---
  ipcMain.handle('source:list', async (_event, workspaceId: string) => {
    return services.source.list(workspaceId)
  })

  ipcMain.handle('source:get', async (_event, id: string) => {
    return services.source.get(id)
  })

  ipcMain.handle('source:selectFile', async () => {
    const focusedWindow = BrowserWindow.getFocusedWindow()
    const options: Electron.OpenDialogOptions = {
      title: 'Select Document to Import',
      properties: ['openFile'],
      filters: [
        { name: 'Supported Documents', extensions: ['pdf', 'txt', 'md'] },
        { name: 'PDF Files', extensions: ['pdf'] },
        { name: 'Text & Markdown Files', extensions: ['txt', 'md'] }
      ]
    }

    const result = focusedWindow
      ? await dialog.showOpenDialog(focusedWindow, options)
      : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true }
    }

    const filePath = result.filePaths[0]
    const fileName = path.basename(filePath)
    return {
      canceled: false,
      filePath,
      fileName
    }
  })

  ipcMain.handle('source:import', async (_event, dto: ImportSourceDTO) => {
    return services.source.importSource(dto)
  })

  ipcMain.handle('source:delete', async (_event, id: string) => {
    return services.source.delete(id)
  })

  // --- AI & Model Handlers ---
  ipcMain.handle('ai:listProviders', async () => {
    return services.ai.listProviders()
  })

  ipcMain.handle(
    'ai:configureProvider',
    async (_event, dto: ConfigureProviderDTO) => {
      return services.ai.configureProvider(dto)
    }
  )

  ipcMain.handle('ai:testConnection', async (_event, providerId: string) => {
    return services.ai.testConnection(providerId)
  })

  ipcMain.handle('ai:listModels', async (_event, providerId?: string) => {
    return services.ai.listModels(providerId)
  })

  ipcMain.handle('ai:detectLocalModels', async () => {
    return services.ai.detectLocalModels()
  })

  ipcMain.handle('ai:listCredentials', async (_event, providerId: string) => {
    return services.ai.listCredentials(providerId)
  })

  ipcMain.handle('ai:saveCredential', async (_event, dto: SaveCredentialDTO) => {
    return services.ai.saveCredential(dto)
  })

  ipcMain.handle('ai:deleteCredential', async (_event, id: string) => {
    return services.ai.deleteCredential(id)
  })

  ipcMain.handle('ai:getPrivacyMode', async () => {
    return services.ai.getPrivacyMode()
  })

  ipcMain.handle('ai:setPrivacyMode', async (_event, enabled: boolean) => {
    return services.ai.setPrivacyMode(enabled)
  })

  // --- Chat Handlers ---
  ipcMain.handle(
    'chat:listConversations',
    async (_event, workspaceId: string) => {
      return services.chat.listConversations(workspaceId)
    }
  )

  ipcMain.handle(
    'chat:createConversation',
    async (_event, workspaceId: string, title?: string) => {
      return services.chat.createConversation(workspaceId, title)
    }
  )

  ipcMain.handle('chat:deleteConversation', async (_event, id: string) => {
    return services.chat.deleteConversation(id)
  })

  ipcMain.handle('chat:listMessages', async (_event, conversationId: string) => {
    return services.chat.listMessages(conversationId)
  })

  ipcMain.handle('chat:sendMessage', async (_event, request: ChatRequest) => {
    return services.chat.sendMessage(request)
  })

  // Streaming message channel
  ipcMain.on(
    'chat:streamMessage',
    async (event, payload: { requestId: string; request: ChatRequest }) => {
      const { requestId, request } = payload
      const channel = `chat:streamChunk:${requestId}`

      try {
        const stream = services.chat.streamMessage(request)
        for await (const chunk of stream) {
          if (!event.sender.isDestroyed()) {
            event.sender.send(channel, chunk)
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err)
        if (!event.sender.isDestroyed()) {
          event.sender.send(channel, { type: 'error', error: msg })
        }
      }
    }
  )

  // --- Test Handlers ---
  ipcMain.handle('tests:list', async (_event, workspaceId: string) => {
    return services.test.list(workspaceId)
  })

  ipcMain.handle('tests:get', async (_event, testId: string) => {
    return services.test.get(testId)
  })

  ipcMain.handle('tests:generate', async (_event, dto: GenerateTestDTO) => {
    return services.test.generateTest(dto)
  })

  ipcMain.handle('tests:submit', async (_event, dto: SubmitTestDTO) => {
    return services.test.submit(dto)
  })

  ipcMain.handle('tests:delete', async (_event, testId: string) => {
    return services.test.delete(testId)
  })

  // --- Flashcard Handlers ---
  ipcMain.handle('flashcards:list', async (_event, workspaceId: string) => {
    return services.flashcard.list(workspaceId)
  })

  ipcMain.handle(
    'flashcards:create',
    async (_event, dto: CreateFlashcardDTO) => {
      return services.flashcard.create(dto)
    }
  )

  ipcMain.handle(
    'flashcards:generate',
    async (_event, dto: GenerateFlashcardsDTO) => {
      return services.flashcard.generateFlashcards(dto)
    }
  )

  ipcMain.handle(
    'flashcards:review',
    async (_event, dto: ReviewFlashcardDTO) => {
      return services.flashcard.review(dto)
    }
  )

  ipcMain.handle('flashcards:delete', async (_event, id: string) => {
    return services.flashcard.delete(id)
  })

  // --- Note Handlers ---
  ipcMain.handle('notes:list', async (_event, workspaceId: string) => {
    return services.note.list(workspaceId)
  })

  ipcMain.handle('notes:create', async (_event, dto: CreateNoteDTO) => {
    return services.note.create(dto)
  })

  ipcMain.handle(
    'notes:update',
    async (_event, id: string, dto: UpdateNoteDTO) => {
      return services.note.update(id, dto)
    }
  )

  ipcMain.handle('notes:delete', async (_event, id: string) => {
    return services.note.delete(id)
  })

  // --- System Info ---
  ipcMain.handle('system:getAppInfo', async () => {
    return {
      version: '0.1.0',
      platform: process.platform
    }
  })
}
