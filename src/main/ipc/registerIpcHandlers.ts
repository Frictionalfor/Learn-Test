import { ipcMain, dialog, BrowserWindow, shell, app } from 'electron'
import type { WorkspaceService } from '../services/WorkspaceService'
import type { SourceService } from '../services/SourceService'
import type { ChatService } from '../services/ChatService'
import type { TestService } from '../services/TestService'
import type { FlashcardService } from '../services/FlashcardService'
import type { NoteService } from '../services/NoteService'
import type { TroubleshootingService } from '../services/TroubleshootingService'
import type { AIService } from '../services/AIService'
import type { LearningToolsService } from '../services/LearningToolsService'
import type { AnalyticsService } from '../services/AnalyticsService'
import type { SearchService } from '../services/SearchService'
import type { ExportService } from '../services/ExportService'
import type { SyncService } from '../services/SyncService'
import { isAllowedReleaseUrl, type UpdateService } from '../services/UpdateService'
import fs from 'fs'
import {
  idSchema,
  optionalIdSchema,
  validateInput,
  createWorkspaceSchema,
  updateWorkspaceSchema,
  workspaceModelSettingsSchema,
  importSourceSchema,
  configureProviderSchema,
  saveCredentialSchema,
  chatRequestSchema,
  chatStreamPayloadSchema,
  generateTestSchema,
  submitTestSchema,
  createFlashcardSchema,
  generateFlashcardsSchema,
  reviewFlashcardSchema,
  createNoteSchema,
  updateNoteSchema,
  summaryRequestSchema,
  explainRequestSchema,
  createTroubleshootingCaseSchema,
  analyzeTroubleshootingCaseSchema,
  updateTroubleshootingCaseSchema,
  noteExportFormatSchema,
  syncModeSchema,
  syncPairWithPeerSchema,
  syncNowSchema,
  syncApproveSchema
} from '@shared/schemas'
import path from 'path'
import type { FileImportAuthorization } from '../security/fileImportAuthorization'
import { isAbortError, normalizeAIError, sanitizeErrorMessage } from '../utils/errorNormalizer'

export interface AppServices {
  workspace: WorkspaceService
  source: SourceService
  chat: ChatService
  test: TestService
  flashcard: FlashcardService
  note: NoteService
  troubleshooting: TroubleshootingService
  ai: AIService
  learning: LearningToolsService
  analytics: AnalyticsService
  search: SearchService
  export: ExportService
  sync: SyncService
  updates: UpdateService
}

// Active streams map to allow true network abort
const activeControllers = new Map<string, AbortController>()

export function registerIpcHandlers(
  services: AppServices,
  approvedFilePaths: FileImportAuthorization
): void {
  // --- Workspace Handlers ---
  ipcMain.handle('workspace:list', async () => {
    return services.workspace.list()
  })

  ipcMain.handle('workspace:listArchived', async () => {
    return services.workspace.listArchived()
  })

  ipcMain.handle('workspace:get', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.workspace.get(validId)
  })

  ipcMain.handle('workspace:create', async (_event, dto: unknown) => {
    const validDto = validateInput(createWorkspaceSchema, dto)
    return services.workspace.create(validDto)
  })

  ipcMain.handle('workspace:update', async (_event, id: unknown, dto: unknown) => {
    const validId = validateInput(idSchema, id)
    const validDto = validateInput(updateWorkspaceSchema, dto)
    return services.workspace.update(validId, validDto)
  })

  ipcMain.handle('workspace:archive', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.workspace.archive(validId)
  })

  ipcMain.handle('workspace:restore', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.workspace.restore(validId)
  })

  ipcMain.handle('workspace:delete', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.workspace.delete(validId)
  })

  ipcMain.handle('workspace:stats', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.workspace.getStats(validId)
  })

  ipcMain.handle('workspace:getSettings', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.workspace.getModelSettings(validId)
  })

  ipcMain.handle('workspace:updateSettings', async (_event, settings: unknown) => {
    const validSettings = validateInput(workspaceModelSettingsSchema, settings)
    return services.workspace.updateModelSettings(validSettings)
  })

  // --- Source Handlers ---
  ipcMain.handle('source:list', async (_event, workspaceId: unknown) => {
    const validWorkspaceId = validateInput(idSchema, workspaceId)
    return services.source.list(validWorkspaceId)
  })

  ipcMain.handle('source:get', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.source.get(validId)
  })

  ipcMain.handle('source:selectFile', async () => {
    const focusedWindow = BrowserWindow.getFocusedWindow()
    const options: Electron.OpenDialogOptions = {
      title: 'Select Document to Import',
      properties: ['openFile'],
      filters: [
        { name: 'Supported Documents', extensions: ['pdf', 'txt', 'md', 'docx'] },
        { name: 'PDF Files', extensions: ['pdf'] },
        { name: 'Word Documents', extensions: ['docx'] },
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
    approvedFilePaths.approve(filePath)
    return {
      canceled: false,
      filePath,
      fileName
    }
  })

  ipcMain.handle('source:import', async (_event, dto: unknown) => {
    const validDto = validateInput(importSourceSchema, dto)
    return services.source.importSource(validDto)
  })

  ipcMain.handle('source:reindex', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.source.reindex(validId)
  })

  ipcMain.handle('source:delete', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.source.delete(validId)
  })

  // --- AI & Model Handlers ---
  ipcMain.handle('ai:listProviders', async () => {
    return services.ai.listProviders()
  })

  ipcMain.handle('ai:configureProvider', async (_event, dto: unknown) => {
    const validDto = validateInput(configureProviderSchema, dto)
    return services.ai.configureProvider(validDto)
  })

  ipcMain.handle('ai:testConnection', async (_event, providerId: unknown) => {
    const validId = validateInput(idSchema, providerId)
    return services.ai.testConnection(validId)
  })

  ipcMain.handle('ai:listModels', async (_event, providerId?: unknown) => {
    const validId = validateInput(optionalIdSchema, providerId)
    return services.ai.listModels(validId)
  })

  ipcMain.handle('ai:detectLocalModels', async () => {
    if (process.env.LEARNTEST_DISABLE_LOCAL_DISCOVERY === '1') return []
    return services.ai.detectLocalModels()
  })

  ipcMain.handle('ai:listCredentials', async (_event, providerId: unknown) => {
    const validId = validateInput(idSchema, providerId)
    return services.ai.listCredentials(validId)
  })

  ipcMain.handle('ai:saveCredential', async (_event, dto: unknown) => {
    const validDto = validateInput(saveCredentialSchema, dto)
    return services.ai.saveCredential(validDto)
  })

  ipcMain.handle('ai:deleteCredential', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.ai.deleteCredential(validId)
  })

  ipcMain.handle('ai:getPrivacyMode', async () => {
    return services.ai.getPrivacyMode()
  })

  ipcMain.handle('ai:setPrivacyMode', async (_event, enabled: boolean) => {
    return services.ai.setPrivacyMode(Boolean(enabled))
  })

  // --- Chat Handlers ---
  ipcMain.handle('chat:listConversations', async (_event, workspaceId: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    return services.chat.listConversations(validId)
  })

  ipcMain.handle(
    'chat:createConversation',
    async (_event, workspaceId: unknown, title?: unknown) => {
      const validWorkspaceId = validateInput(idSchema, workspaceId)
      const validTitle = typeof title === 'string' && title.trim() ? title.trim() : undefined
      return services.chat.createConversation(validWorkspaceId, validTitle)
    }
  )

  ipcMain.handle('chat:deleteConversation', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.chat.deleteConversation(validId)
  })

  ipcMain.handle('chat:listMessages', async (_event, conversationId: unknown) => {
    const validId = validateInput(idSchema, conversationId)
    return services.chat.listMessages(validId)
  })

  ipcMain.handle('chat:sendMessage', async (_event, request: unknown) => {
    const validRequest = validateInput(chatRequestSchema, request)
    return services.chat.sendMessage(validRequest)
  })

  ipcMain.handle('chat:stopStream', async (_event, requestId: unknown) => {
    const validId = validateInput(idSchema, requestId)
    const controller = activeControllers.get(validId)
    if (controller) {
      controller.abort()
      activeControllers.delete(validId)
    }
    return true
  })

  // --- Troubleshooting Handlers ---
  ipcMain.handle('troubleshooting:list', async (_event, workspaceId: unknown) => {
    const validWorkspaceId = validateInput(idSchema, workspaceId)
    return services.troubleshooting.list(validWorkspaceId)
  })

  ipcMain.handle('troubleshooting:create', async (_event, dto: unknown) => {
    const validDto = validateInput(createTroubleshootingCaseSchema, dto)
    return services.troubleshooting.create(validDto)
  })

  ipcMain.handle(
    'troubleshooting:analyze',
    async (_event, id: unknown, dto: unknown) => {
      const validId = validateInput(idSchema, id)
      const validDto = validateInput(analyzeTroubleshootingCaseSchema, dto)
      return services.troubleshooting.analyze(validId, validDto)
    }
  )

  ipcMain.handle(
    'troubleshooting:update',
    async (_event, id: unknown, workspaceId: unknown, dto: unknown) => {
      const validId = validateInput(idSchema, id)
      const validWorkspaceId = validateInput(idSchema, workspaceId)
      const validDto = validateInput(updateTroubleshootingCaseSchema, dto)
      return services.troubleshooting.update(validId, validWorkspaceId, validDto)
    }
  )

  ipcMain.handle(
    'troubleshooting:delete',
    async (_event, id: unknown, workspaceId: unknown) => {
      const validId = validateInput(idSchema, id)
      const validWorkspaceId = validateInput(idSchema, workspaceId)
      return services.troubleshooting.delete(validId, validWorkspaceId)
    }
  )

  // Streaming message channel
  ipcMain.on('chat:streamMessage', async (event, rawPayload: unknown) => {
    let payload
    try {
      payload = validateInput(chatStreamPayloadSchema, rawPayload)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      event.sender.send('chat:streamChunk:unknown', { type: 'error', error: msg })
      return
    }

    const { requestId, request } = payload
    const channel = `chat:streamChunk:${requestId}`
    const controller = new AbortController()
    activeControllers.set(requestId, controller)

    const onSenderDestroyed = (): void => {
      controller.abort()
      activeControllers.delete(requestId)
    }
    event.sender.once('destroyed', onSenderDestroyed)

    try {
      const stream = services.chat.streamMessage(request, controller.signal)
      for await (const chunk of stream) {
        if (controller.signal.aborted) {
          if (!event.sender.isDestroyed()) {
            event.sender.send(channel, { type: 'done' })
          }
          break
        }
        if (!event.sender.isDestroyed()) {
          event.sender.send(channel, chunk)
        }
      }
    } catch (err: unknown) {
      if (controller.signal.aborted || isAbortError(err)) {
        if (!event.sender.isDestroyed()) {
          event.sender.send(channel, { type: 'done' })
        }
      } else {
        const normalized = normalizeAIError(err)
        if (!event.sender.isDestroyed()) {
          event.sender.send(channel, {
            type: 'error',
            error: sanitizeErrorMessage(normalized.message),
            errorCategory: normalized.category,
            errorCode: normalized.code
          })
        }
      }
    } finally {
      if (!event.sender.isDestroyed()) {
        event.sender.removeListener('destroyed', onSenderDestroyed)
      }
      activeControllers.delete(requestId)
    }
  })

  // --- Test Handlers ---
  ipcMain.handle('tests:list', async (_event, workspaceId: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    return services.test.list(validId)
  })

  ipcMain.handle('tests:get', async (_event, testId: unknown) => {
    const validId = validateInput(idSchema, testId)
    return services.test.get(validId)
  })

  ipcMain.handle('tests:generate', async (_event, dto: unknown) => {
    const validDto = validateInput(generateTestSchema, dto)
    return services.test.generateTest(validDto)
  })

  ipcMain.handle('tests:submit', async (_event, dto: unknown) => {
    const validDto = validateInput(submitTestSchema, dto)
    return services.test.submit(validDto)
  })

  ipcMain.handle('tests:delete', async (_event, testId: unknown) => {
    const validId = validateInput(idSchema, testId)
    return services.test.delete(validId)
  })

  // --- Flashcard Handlers ---
  ipcMain.handle('flashcards:list', async (_event, workspaceId: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    return services.flashcard.list(validId)
  })

  ipcMain.handle('flashcards:create', async (_event, dto: unknown) => {
    const validDto = validateInput(createFlashcardSchema, dto)
    return services.flashcard.create(validDto)
  })

  ipcMain.handle('flashcards:generate', async (_event, dto: unknown) => {
    const validDto = validateInput(generateFlashcardsSchema, dto)
    return services.flashcard.generateFlashcards(validDto)
  })

  ipcMain.handle('flashcards:review', async (_event, dto: unknown) => {
    const validDto = validateInput(reviewFlashcardSchema, dto)
    return services.flashcard.review(validDto)
  })

  ipcMain.handle('flashcards:delete', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.flashcard.delete(validId)
  })

  // --- Note Handlers ---
  ipcMain.handle('notes:list', async (_event, workspaceId: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    return services.note.list(validId)
  })

  ipcMain.handle('notes:create', async (_event, dto: unknown) => {
    const validDto = validateInput(createNoteSchema, dto)
    return services.note.create(validDto)
  })

  ipcMain.handle('notes:update', async (_event, id: unknown, dto: unknown) => {
    const validId = validateInput(idSchema, id)
    const validDto = validateInput(updateNoteSchema, dto)
    return services.note.update(validId, validDto)
  })

  ipcMain.handle('notes:delete', async (_event, id: unknown) => {
    const validId = validateInput(idSchema, id)
    return services.note.delete(validId)
  })

  // --- Learning Tools Handlers ---
  ipcMain.handle('learning:generateSummary', async (_event, req: unknown) => {
    const validReq = validateInput(summaryRequestSchema, req)
    return services.learning.generateSummary(validReq)
  })

  ipcMain.handle('learning:explainConcept', async (_event, req: unknown) => {
    const validReq = validateInput(explainRequestSchema, req)
    return services.learning.explainConcept(validReq)
  })

  // --- Analytics Handlers ---
  ipcMain.handle('analytics:getWorkspaceAnalytics', async (_event, workspaceId: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    return services.analytics.getWorkspaceAnalytics(validId)
  })

  ipcMain.handle(
    'analytics:recordSession',
    async (_event, workspaceId: unknown, durationSeconds: unknown) => {
      const validId = validateInput(idSchema, workspaceId)
      const validDuration =
        typeof durationSeconds === 'number' && durationSeconds > 0
          ? Math.round(durationSeconds)
          : 0
      return services.analytics.recordSession(validId, validDuration)
    }
  )

  // --- Search Handlers ---
  ipcMain.handle('search:globalSearch', async (_event, workspaceId: unknown, query: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    const validQuery = typeof query === 'string' ? query : ''
    return services.search.globalSearch(validId, validQuery)
  })

  // --- Export Handlers ---
  ipcMain.handle('export:exportWorkspace', async (_event, workspaceId: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    return services.export.exportWorkspace(validId)
  })

  ipcMain.handle('export:exportNotesMarkdown', async (_event, workspaceId: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    return services.export.exportNotesMarkdown(validId)
  })

  ipcMain.handle('export:exportNote', async (_event, noteId: unknown, format: unknown) => {
    const validId = validateInput(idSchema, noteId)
    const validFormat = validateInput(noteExportFormatSchema, format)
    const { buffer, filename } = services.export.exportNoteBuffer(validId, validFormat)
    const filterName =
      validFormat === 'pdf'
        ? 'PDF Document'
        : validFormat === 'docx'
          ? 'Word Document'
          : 'Plain Text'
    const res = await dialog.showSaveDialog({
      title: `Export Note as ${validFormat.toUpperCase()}`,
      defaultPath: filename,
      filters: [{ name: filterName, extensions: [validFormat] }]
    })
    if (res.canceled || !res.filePath) {
      return { canceled: true, format: validFormat }
    }
    fs.writeFileSync(res.filePath, buffer)
    return {
      canceled: false,
      filePath: res.filePath,
      fileName: path.basename(res.filePath),
      format: validFormat,
      sizeBytes: buffer.length
    }
  })

  ipcMain.handle('export:exportAllNotes', async (_event, workspaceId: unknown, format: unknown) => {
    const validId = validateInput(idSchema, workspaceId)
    const validFormat = validateInput(noteExportFormatSchema, format)
    const { buffer, filename } = services.export.exportAllNotesBuffer(validId, validFormat)
    const filterName =
      validFormat === 'pdf'
        ? 'PDF Document'
        : validFormat === 'docx'
          ? 'Word Document'
          : 'Plain Text'
    const res = await dialog.showSaveDialog({
      title: `Export All Notes as ${validFormat.toUpperCase()}`,
      defaultPath: filename,
      filters: [{ name: filterName, extensions: [validFormat] }]
    })
    if (res.canceled || !res.filePath) {
      return { canceled: true, format: validFormat }
    }
    fs.writeFileSync(res.filePath, buffer)
    return {
      canceled: false,
      filePath: res.filePath,
      fileName: path.basename(res.filePath),
      format: validFormat,
      sizeBytes: buffer.length
    }
  })

  // --- Device Sync Handlers (QR + OTP Encrypted LAN Sync) ---
  ipcMain.handle('sync:getStatus', async () => {
    return services.sync.getStatus()
  })

  ipcMain.handle('sync:setMode', async (_event, mode: unknown) => {
    const validMode = validateInput(syncModeSchema, mode)
    return services.sync.setMode(validMode)
  })

  ipcMain.handle('sync:startPairing', async () => {
    return services.sync.startPairing()
  })

  ipcMain.handle(
    'sync:pairWithPeer',
    async (_event, pairingUri: unknown, otp: unknown, workspaceId: unknown) => {
      const valid = validateInput(syncPairWithPeerSchema, { pairingUri, otp, workspaceId })
      return services.sync.pairWithPeer(valid.pairingUri, valid.otp, valid.workspaceId)
    }
  )

  ipcMain.handle('sync:syncNow', async (_event, peerId: unknown, workspaceId: unknown) => {
    const valid = validateInput(syncNowSchema, { peerId, workspaceId })
    return services.sync.syncNow(valid.peerId, valid.workspaceId)
  })

  ipcMain.handle(
    'sync:approvePending',
    async (_event, requestId: unknown, workspaceId: unknown) => {
      const valid = validateInput(syncApproveSchema, { requestId, workspaceId })
      return services.sync.approvePending(valid.requestId, valid.workspaceId)
    }
  )

  ipcMain.handle('sync:rejectPending', async (_event, requestId: unknown) => {
    const validId = validateInput(idSchema, requestId)
    return services.sync.rejectPending(validId)
  })

  ipcMain.handle('sync:removePeer', async (_event, peerId: unknown) => {
    const validId = validateInput(idSchema, peerId)
    return services.sync.removePeer(validId)
  })

  // --- System Info & Update Checker ---
  ipcMain.handle('system:getAppInfo', async () => {
    return {
      version: app.getVersion(),
      platform: process.platform
    }
  })

  ipcMain.handle('system:checkForUpdates', async (_event, ignoreDismissed: unknown) => {
    return services.updates.checkForUpdates(Boolean(ignoreDismissed))
  })

  ipcMain.handle('system:dismissUpdate', async (_event, version: unknown) => {
    if (typeof version === 'string' && version.trim().length > 0 && version.length <= 32) {
      services.updates.dismissVersion(version)
    }
  })

  ipcMain.handle('system:openReleaseUrl', async (_event, url: unknown) => {
    if (typeof url !== 'string' || !isAllowedReleaseUrl(url)) {
      return false
    }
    await shell.openExternal(url)
    return true
  })
}
