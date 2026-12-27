import { app, BrowserWindow, shell } from 'electron'
import fs from 'fs'
import path from 'path'
import { DatabaseConnection } from './database/connection'
import { CredentialStorage } from './security/credentialStorage'
import { WorkspaceRepository } from './database/repositories/WorkspaceRepository'
import { SourceRepository } from './database/repositories/SourceRepository'
import { DocumentRepository } from './database/repositories/DocumentRepository'
import { ChunkRepository } from './database/repositories/ChunkRepository'
import { ConversationRepository } from './database/repositories/ConversationRepository'
import { MessageRepository } from './database/repositories/MessageRepository'
import { ProviderRepository } from './database/repositories/ProviderRepository'
import { CredentialRepository } from './database/repositories/CredentialRepository'
import { ModelRepository } from './database/repositories/ModelRepository'
import { TestRepository } from './database/repositories/TestRepository'
import { FlashcardRepository } from './database/repositories/FlashcardRepository'
import { NoteRepository } from './database/repositories/NoteRepository'
import { TroubleshootingRepository } from './database/repositories/TroubleshootingRepository'
import { SettingsRepository } from './database/repositories/SettingsRepository'
import { ParserRegistry } from './rag/parsers/ParserRegistry'
import { DocumentChunker } from './rag/chunker'
import { Retriever } from './rag/retriever'
import { LocalEmbeddingProvider } from './rag/embeddings/LocalEmbeddingProvider'
import { FileImportAuthorization } from './security/fileImportAuthorization'
import { ProviderRegistry } from './ai/ProviderRegistry'
import { ModelRouter } from './ai/ModelRouter'
import { AIGateway } from './ai/AIGateway'
import { WorkspaceService } from './services/WorkspaceService'
import { SourceService } from './services/SourceService'
import { ChatService } from './services/ChatService'
import { TestService } from './services/TestService'
import { FlashcardService } from './services/FlashcardService'
import { NoteService } from './services/NoteService'
import { TroubleshootingService } from './services/TroubleshootingService'
import { AIService } from './services/AIService'
import { LearningToolsService } from './services/LearningToolsService'
import { AnalyticsService } from './services/AnalyticsService'
import { SearchService } from './services/SearchService'
import { ExportService } from './services/ExportService'
import { SyncService } from './services/SyncService'
import { UpdateService } from './services/UpdateService'
import { registerIpcHandlers } from './ipc/registerIpcHandlers'

if (process.env.LEARNTEST_USER_DATA_DIR) {
  app.setPath('userData', path.resolve(process.env.LEARNTEST_USER_DATA_DIR))
}

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.resolve(__dirname, '../../build/icon.png')

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: false,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#0f172a', // Clean slate-900 desktop aesthetic
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  // Safety fallback: ensure window is displayed if ready-to-show is delayed
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.show()
    }
  }, 1000)

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error(`Failed to load ${validatedURL}: [${errorCode}] ${errorDescription}`)
  })

  // Open external links in default browser (strictly http/https only)
  mainWindow.webContents.setWindowOpenHandler((details) => {
    try {
      const parsed = new URL(details.url)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        shell.openExternal(details.url)
      }
    } catch {
      // Ignore malformed URLs
    }
    return { action: 'deny' }
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  const userData = app.getPath('userData')
  const dbPath = path.join(userData, 'learntest.sqlite')

  // Initialize Database
  const dbConn = new DatabaseConnection(dbPath)
  const db = dbConn.instance

  // Repositories
  const workspaceRepo = new WorkspaceRepository(db)
  const sourceRepo = new SourceRepository(db)
  const docRepo = new DocumentRepository(db)
  const chunkRepo = new ChunkRepository(db)
  const convRepo = new ConversationRepository(db)
  const msgRepo = new MessageRepository(db)
  const providerRepo = new ProviderRepository(db)
  const credRepo = new CredentialRepository(db)
  const modelRepo = new ModelRepository(db)
  const testRepo = new TestRepository(db)
  const flashcardRepo = new FlashcardRepository(db)
  const noteRepo = new NoteRepository(db)
  const troubleshootingRepo = new TroubleshootingRepository(db)
  const settingsRepo = new SettingsRepository(db)

  // Security & Storage
  const credStorage = new CredentialStorage(userData)

  // Security: native-dialog file import authorization
  const approvedFilePaths = new FileImportAuthorization()

  // RAG Pipeline (hybrid FTS5 + local embeddings when available)
  const parserRegistry = new ParserRegistry()
  const chunker = new DocumentChunker()
  const embeddingProvider = new LocalEmbeddingProvider(modelRepo, providerRepo)
  const retriever = new Retriever(chunkRepo, sourceRepo, embeddingProvider)

  // AI Subsystem
  const providerRegistry = new ProviderRegistry()
  const modelRouter = new ModelRouter(
    providerRegistry,
    modelRepo,
    providerRepo,
    credRepo,
    settingsRepo,
    credStorage
  )
  const aiGateway = new AIGateway(modelRouter, providerRegistry, modelRepo, providerRepo)

  // Application Services
  const workspaceService = new WorkspaceService(workspaceRepo)
  const sourceService = new SourceService(
    sourceRepo,
    docRepo,
    chunkRepo,
    parserRegistry,
    chunker,
    userData,
    approvedFilePaths
  )
  const chatService = new ChatService(convRepo, msgRepo, retriever, aiGateway)
  const testService = new TestService(testRepo, retriever, aiGateway)
  const flashcardService = new FlashcardService(flashcardRepo, retriever, aiGateway)
  const noteService = new NoteService(noteRepo)
  const troubleshootingService = new TroubleshootingService(
    troubleshootingRepo,
    retriever,
    aiGateway
  )
  const aiService = new AIService(
    providerRepo,
    credRepo,
    modelRepo,
    settingsRepo,
    providerRegistry,
    aiGateway,
    credStorage
  )
  const learningToolsService = new LearningToolsService(
    noteRepo,
    retriever,
    aiGateway
  )
  const analyticsService = new AnalyticsService(db)
  const searchService = new SearchService(db)
  const exportService = new ExportService(
    workspaceRepo,
    sourceRepo,
    noteRepo,
    flashcardRepo,
    testRepo
  )
  const syncService = new SyncService(db, settingsRepo, workspaceRepo, credStorage)
  const updateService = new UpdateService(app.getVersion(), settingsRepo)

  // Register Secure IPC Handlers
  registerIpcHandlers({
    workspace: workspaceService,
    source: sourceService,
    chat: chatService,
    test: testService,
    flashcard: flashcardService,
    note: noteService,
    troubleshooting: troubleshootingService,
    ai: aiService,
    learning: learningToolsService,
    analytics: analyticsService,
    search: searchService,
    export: exportService,
    sync: syncService,
    updates: updateService
  }, approvedFilePaths)

  app.on('before-quit', () => {
    syncService.stop().catch(() => {})
  })

  // Detect local models in the background on startup (Ollama, LM Studio)
  if (process.env.LEARNTEST_DISABLE_LOCAL_DISCOVERY !== '1') {
    aiGateway.discoverLocalModels().catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err)
      console.warn(`[Startup] Local model discovery failed: ${msg}`)
    })
  }

  // Create UI Window
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
