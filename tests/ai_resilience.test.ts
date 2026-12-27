import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { DatabaseConnection } from '../src/main/database/connection'
import { ProviderRepository } from '../src/main/database/repositories/ProviderRepository'
import { ModelRepository } from '../src/main/database/repositories/ModelRepository'
import { CredentialRepository } from '../src/main/database/repositories/CredentialRepository'
import { SettingsRepository } from '../src/main/database/repositories/SettingsRepository'
import { WorkspaceRepository } from '../src/main/database/repositories/WorkspaceRepository'
import { SourceRepository } from '../src/main/database/repositories/SourceRepository'
import { DocumentRepository } from '../src/main/database/repositories/DocumentRepository'
import { ChunkRepository } from '../src/main/database/repositories/ChunkRepository'
import { TestRepository } from '../src/main/database/repositories/TestRepository'
import { ConversationRepository } from '../src/main/database/repositories/ConversationRepository'
import { MessageRepository } from '../src/main/database/repositories/MessageRepository'
import { CredentialStorage } from '../src/main/security/credentialStorage'
import { ProviderRegistry } from '../src/main/ai/ProviderRegistry'
import { ModelRouter } from '../src/main/ai/ModelRouter'
import { AIGateway } from '../src/main/ai/AIGateway'
import type { AIProvider, AdapterStreamChunk } from '../src/main/ai/AIProvider'
import { LocalEmbeddingProvider } from '../src/main/rag/embeddings/LocalEmbeddingProvider'
import { Retriever } from '../src/main/rag/retriever'
import { TestService } from '../src/main/services/TestService'
import { ChatService } from '../src/main/services/ChatService'
import { normalizeAIError, sanitizeErrorMessage } from '../src/main/utils/errorNormalizer'
import type { Model } from '../src/shared/types/provider'

function makeModel(overrides: Partial<Model> & Pick<Model, 'id' | 'providerId' | 'modelId' | 'displayName' | 'source'>): Model {
  return {
    capabilities: {
      chat: true,
      streaming: true,
      vision: false,
      embeddings: false,
      tools: false,
      structuredOutput: true
    },
    available: true,
    ...overrides
  }
}

describe('Credential Storage, Resilient Routing, Embeddings & Error Normalization', () => {
  let dbConn: DatabaseConnection
  let tempDir: string

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learntest-resilience-'))
    dbConn = new DatabaseConnection(':memory:', path.resolve(__dirname, '../migrations'))
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    dbConn.close()
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  describe('CredentialStorage hardening', () => {
    it('rejects unknown/unprefixed formats instead of returning plaintext', () => {
      const storage = new CredentialStorage(tempDir)
      expect(() => storage.decrypt('sk-raw-plaintext-key')).toThrow(/Unsupported credential/i)
      expect(() => storage.decrypt('')).toThrow(/empty or invalid/i)
      expect(storage.canDecrypt('sk-raw-plaintext-key')).toBe(false)
    })

    it('fails cleanly when .keyset is missing or corrupted during decrypt without regenerating', () => {
      const storage = new CredentialStorage(tempDir)
      const token = storage.encrypt('super-secret-value-1234')
      const keyFile = path.join(tempDir, '.keyset')

      expect(storage.canDecrypt(token)).toBe(true)
      expect(storage.decrypt(token)).toBe('super-secret-value-1234')

      // Delete keyset: decrypt must throw AND must not create a replacement key
      fs.unlinkSync(keyFile)
      expect(() => storage.decrypt(token)).toThrow(/missing/i)
      expect(fs.existsSync(keyFile)).toBe(false)
      expect(storage.canDecrypt(token)).toBe(false)

      // Corrupt keyset
      fs.writeFileSync(keyFile, 'not-a-valid-hex-key')
      expect(() => storage.decrypt(token)).toThrow(/corrupted/i)
    })

    it('rejects safe: tokens when OS safeStorage is unavailable', () => {
      const storage = new CredentialStorage(tempDir)
      expect(() => storage.decrypt('safe:YWJjZA==')).toThrow(/OS secure storage is unavailable/i)
      expect(storage.canDecrypt('safe:YWJjZA==')).toBe(false)
    })
  })

  describe('ModelRouter credential verification & fallback rules', () => {
    it('skips stale undecryptable Gemini credentials and falls back to available Ollama model', () => {
      const db = dbConn.instance
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const credRepo = new CredentialRepository(db)
      const settingsRepo = new SettingsRepository(db)
      const credStorage = new CredentialStorage(tempDir)
      const registry = new ProviderRegistry()
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      providerRepo.upsert({ id: 'gemini', name: 'Google Gemini', type: 'gemini', enabled: true, isLocal: false })
      providerRepo.upsert({ id: 'ollama', name: 'Ollama', type: 'ollama', enabled: true, isLocal: true })

      // Stale safe: credential cannot decrypt in headless/unavailable environment
      credRepo.create({
        id: 'cred-gemini',
        providerId: 'gemini',
        name: 'Stale Gemini Key',
        secureReference: 'safe:c3RhbGUtY3JlZA==',
        isDefault: true
      })

      modelRepo.upsertBatch([
        makeModel({
          id: 'gemini:gemini-3.6-flash',
          providerId: 'gemini',
          modelId: 'gemini-3.6-flash',
          displayName: 'Gemini 3.6 Flash',
          source: 'cloud'
        }),
        makeModel({
          id: 'ollama:qwen3:1.7b',
          providerId: 'ollama',
          modelId: 'qwen3:1.7b',
          displayName: 'qwen3:1.7b (Local)',
          source: 'local'
        })
      ])

      const router = new ModelRouter(registry, modelRepo, providerRepo, credRepo, settingsRepo, credStorage)

      // Auto-route selects Ollama
      const auto = router.resolve()
      expect(auto.model.id).toBe('ollama:qwen3:1.7b')

      // Explicit request for broken Gemini falls back to Ollama instead of blocking
      const candidates = router.resolveCandidates('gemini:gemini-3.6-flash')
      expect(candidates.length).toBe(1)
      expect(candidates[0].model.id).toBe('ollama:qwen3:1.7b')
      expect(candidates[0].isFallback).toBe(true)
      expect(candidates[0].fallbackReason).toContain('could not be decrypted')
      expect(warnSpy).toHaveBeenCalled()
    })

    it('throws AUTHENTICATION error when undecryptable cloud credential has no fallback', () => {
      const db = dbConn.instance
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const credRepo = new CredentialRepository(db)
      const settingsRepo = new SettingsRepository(db)
      const credStorage = new CredentialStorage(tempDir)
      const registry = new ProviderRegistry()
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      providerRepo.upsert({ id: 'gemini', name: 'Google Gemini', type: 'gemini', enabled: true, isLocal: false })
      credRepo.create({
        id: 'cred-gemini',
        providerId: 'gemini',
        name: 'Stale Key',
        secureReference: 'safe:c3RhbGUtY3JlZA==',
        isDefault: true
      })
      modelRepo.upsert(
        makeModel({
          id: 'gemini:gemini-3.6-flash',
          providerId: 'gemini',
          modelId: 'gemini-3.6-flash',
          displayName: 'Gemini 3.6 Flash',
          source: 'cloud'
        })
      )

      const router = new ModelRouter(registry, modelRepo, providerRepo, credRepo, settingsRepo, credStorage)
      expect(() => router.resolve()).toThrow(/could not be decrypted/i)
      expect(() => router.resolve('gemini:gemini-3.6-flash')).toThrow(/could not be decrypted/i)
    })

    it('never falls back from an explicitly selected local model to a cloud model', () => {
      const db = dbConn.instance
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const credRepo = new CredentialRepository(db)
      const settingsRepo = new SettingsRepository(db)
      const credStorage = new CredentialStorage(tempDir)
      const registry = new ProviderRegistry()

      providerRepo.upsert({ id: 'openai', name: 'OpenAI', type: 'openai', enabled: true, isLocal: false })
      providerRepo.upsert({ id: 'ollama', name: 'Ollama', type: 'ollama', enabled: true, isLocal: true })
      credRepo.create({
        id: 'cred-openai',
        providerId: 'openai',
        name: 'Valid Key',
        secureReference: credStorage.encrypt('sk-valid-key-123456'),
        isDefault: true
      })

      modelRepo.upsertBatch([
        makeModel({
          id: 'openai:gpt-4o',
          providerId: 'openai',
          modelId: 'gpt-4o',
          displayName: 'GPT-4o',
          source: 'cloud'
        }),
        makeModel({
          id: 'ollama:llama3.2',
          providerId: 'ollama',
          modelId: 'llama3.2',
          displayName: 'Llama 3.2 (Local)',
          source: 'local'
        })
      ])

      const router = new ModelRouter(registry, modelRepo, providerRepo, credRepo, settingsRepo, credStorage)
      const candidates = router.resolveCandidates('ollama:llama3.2')
      expect(candidates.map((c) => c.model.id)).toEqual(['ollama:llama3.2'])
    })
  })

  describe('AIGateway fallback, local runtime probe & streaming boundaries', () => {
    it('fails over from a failing cloud provider to Ollama in both chat and streamChat', async () => {
      const db = dbConn.instance
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const credRepo = new CredentialRepository(db)
      const settingsRepo = new SettingsRepository(db)
      const credStorage = new CredentialStorage(tempDir)
      const registry = new ProviderRegistry()
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      const failingCloud: AIProvider = {
        id: 'gemini',
        name: 'Google Gemini',
        type: 'gemini',
        isLocal: false,
        testConnection: async () => ({ success: false, message: '401 Unauthorized' }),
        listModels: async () => [],
        chat: async () => {
          throw new Error('Gemini error (401): Invalid API key')
        },
        async *streamChat() {
          yield { type: 'error', error: 'Gemini error (401): Invalid API key' }
        }
      }

      const healthyLocal: AIProvider = {
        id: 'ollama',
        name: 'Ollama',
        type: 'ollama',
        isLocal: true,
        testConnection: async () => ({ success: true, message: 'Connected', modelsFound: 1 }),
        listModels: async () => [],
        chat: async () => 'Answer from Ollama',
        async *streamChat() {
          yield { type: 'text', content: 'Stream ' }
          yield { type: 'text', content: 'from Ollama' }
          yield { type: 'done' }
        }
      }

      registry.register(failingCloud)
      registry.register(healthyLocal)

      providerRepo.upsert({ id: 'gemini', name: 'Google Gemini', type: 'gemini', enabled: true, isLocal: false })
      providerRepo.upsert({ id: 'ollama', name: 'Ollama', type: 'ollama', enabled: true, isLocal: true })
      credRepo.create({
        id: 'cred-gemini',
        providerId: 'gemini',
        name: 'Bad Key',
        secureReference: credStorage.encrypt('AIzaBadKeyValue123456789012345'),
        isDefault: true
      })
      modelRepo.upsertBatch([
        makeModel({
          id: 'gemini:gemini-3.6-flash',
          providerId: 'gemini',
          modelId: 'gemini-3.6-flash',
          displayName: 'Gemini 3.6 Flash',
          source: 'cloud'
        }),
        makeModel({
          id: 'ollama:qwen3:1.7b',
          providerId: 'ollama',
          modelId: 'qwen3:1.7b',
          displayName: 'qwen3:1.7b (Local)',
          source: 'local'
        })
      ])

      const router = new ModelRouter(registry, modelRepo, providerRepo, credRepo, settingsRepo, credStorage)
      const gateway = new AIGateway(router, registry, modelRepo, providerRepo)

      const chatRes = await gateway.chat(
        { modelId: '', messages: [{ role: 'user', content: 'Hi' }] },
        'gemini:gemini-3.6-flash'
      )
      expect(chatRes.text).toBe('Answer from Ollama')
      expect(chatRes.modelUsed.id).toBe('ollama:qwen3:1.7b')
      expect(chatRes.fallbackUsed).toBe(true)

      const chunks: AdapterStreamChunk[] = []
      for await (const chunk of gateway.streamChat(
        { modelId: '', messages: [{ role: 'user', content: 'Hi' }] },
        'gemini:gemini-3.6-flash'
      )) {
        chunks.push(chunk)
      }
      const text = chunks.filter((c) => c.type === 'text').map((c) => c.content).join('')
      expect(text).toBe('Stream from Ollama')
      expect(chunks.some((c) => c.type === 'done')).toBe(true)
    })

    it('reports local runtime unavailable immediately in local-only mode without calling chat', async () => {
      const db = dbConn.instance
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const credRepo = new CredentialRepository(db)
      const settingsRepo = new SettingsRepository(db)
      const credStorage = new CredentialStorage(tempDir)
      const registry = new ProviderRegistry()
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      const chatSpy = vi.fn(async () => 'should not be called')
      const offlineOllama: AIProvider = {
        id: 'ollama',
        name: 'Ollama',
        type: 'ollama',
        isLocal: true,
        testConnection: async () => ({ success: false, message: 'ECONNREFUSED' }),
        listModels: async () => [],
        chat: chatSpy,
        async *streamChat() {
          yield { type: 'text', content: 'should not happen' }
        }
      }

      registry.register(offlineOllama)
      providerRepo.upsert({ id: 'ollama', name: 'Ollama', type: 'ollama', enabled: true, isLocal: true })
      modelRepo.upsert(
        makeModel({
          id: 'ollama:qwen3:1.7b',
          providerId: 'ollama',
          modelId: 'qwen3:1.7b',
          displayName: 'qwen3:1.7b (Local)',
          source: 'local'
        })
      )
      settingsRepo.setBoolean('privacy_local_only', true)

      const router = new ModelRouter(registry, modelRepo, providerRepo, credRepo, settingsRepo, credStorage)
      const gateway = new AIGateway(router, registry, modelRepo, providerRepo)

      await expect(
        gateway.chat({ modelId: '', messages: [{ role: 'user', content: 'Hello' }] })
      ).rejects.toMatchObject({
        category: 'NETWORK',
        code: 'LOCAL_RUNTIME_UNAVAILABLE'
      })
      expect(chatSpy).not.toHaveBeenCalled()
    })

    it('catches resolution errors inside streamChat and yields a normalized error chunk', async () => {
      const db = dbConn.instance
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const credRepo = new CredentialRepository(db)
      const settingsRepo = new SettingsRepository(db)
      const credStorage = new CredentialStorage(tempDir)
      const registry = new ProviderRegistry()
      const router = new ModelRouter(registry, modelRepo, providerRepo, credRepo, settingsRepo, credStorage)
      const gateway = new AIGateway(router, registry, modelRepo, providerRepo)

      const chunks = []
      for await (const chunk of gateway.streamChat({
        modelId: '',
        messages: [{ role: 'user', content: 'Hello' }]
      })) {
        chunks.push(chunk)
      }
      expect(chunks).toHaveLength(1)
      expect(chunks[0].type).toBe('error')
      expect(chunks[0].errorCategory).toBe('MODEL')
      expect(chunks[0].error).toMatch(/No AI model configured/i)
    })

    it('does not splice fallback output after partial text has already been streamed', async () => {
      const db = dbConn.instance
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const credRepo = new CredentialRepository(db)
      const settingsRepo = new SettingsRepository(db)
      const credStorage = new CredentialStorage(tempDir)
      const registry = new ProviderRegistry()
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      const partialCloud: AIProvider = {
        id: 'openai',
        name: 'OpenAI',
        type: 'openai',
        isLocal: false,
        testConnection: async () => ({ success: true, message: 'OK' }),
        listModels: async () => [],
        chat: async () => 'nope',
        async *streamChat() {
          yield { type: 'text', content: 'Partial answer...' }
          throw new Error('ECONNRESET mid-stream')
        }
      }
      const fallbackLocal: AIProvider = {
        id: 'ollama',
        name: 'Ollama',
        type: 'ollama',
        isLocal: true,
        testConnection: async () => ({ success: true, message: 'OK' }),
        listModels: async () => [],
        chat: async () => 'fallback',
        async *streamChat() {
          yield { type: 'text', content: 'SHOULD_NOT_SPLICE' }
          yield { type: 'done' }
        }
      }

      registry.register(partialCloud)
      registry.register(fallbackLocal)
      providerRepo.upsert({ id: 'openai', name: 'OpenAI', type: 'openai', enabled: true, isLocal: false })
      providerRepo.upsert({ id: 'ollama', name: 'Ollama', type: 'ollama', enabled: true, isLocal: true })
      credRepo.create({
        id: 'cred-openai',
        providerId: 'openai',
        name: 'Key',
        secureReference: credStorage.encrypt('sk-valid-123456789'),
        isDefault: true
      })
      modelRepo.upsertBatch([
        makeModel({ id: 'openai:gpt-4o', providerId: 'openai', modelId: 'gpt-4o', displayName: 'GPT-4o', source: 'cloud' }),
        makeModel({ id: 'ollama:qwen3', providerId: 'ollama', modelId: 'qwen3', displayName: 'Qwen3', source: 'local' })
      ])

      const router = new ModelRouter(registry, modelRepo, providerRepo, credRepo, settingsRepo, credStorage)
      const gateway = new AIGateway(router, registry, modelRepo, providerRepo)

      const chunks = []
      for await (const chunk of gateway.streamChat(
        { modelId: '', messages: [{ role: 'user', content: 'Hi' }] },
        'openai:gpt-4o'
      )) {
        chunks.push(chunk)
      }
      expect(chunks.some((c) => c.content === 'SHOULD_NOT_SPLICE')).toBe(false)
      expect(chunks[0].type).toBe('text')
      expect(chunks[1].type).toBe('error')
    })

    it('handles ChatService stream abort without saving an empty assistant message', async () => {
      const db = dbConn.instance
      const wsRepo = new WorkspaceRepository(db)
      const srcRepo = new SourceRepository(db)
      const chunkRepo = new ChunkRepository(db)
      const convRepo = new ConversationRepository(db)
      const msgRepo = new MessageRepository(db)
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const credRepo = new CredentialRepository(db)
      const settingsRepo = new SettingsRepository(db)
      const credStorage = new CredentialStorage(tempDir)
      const registry = new ProviderRegistry()
      const router = new ModelRouter(registry, modelRepo, providerRepo, credRepo, settingsRepo, credStorage)
      const gateway = new AIGateway(router, registry, modelRepo, providerRepo)
      const retriever = new Retriever(chunkRepo, srcRepo)
      const chatService = new ChatService(convRepo, msgRepo, retriever, gateway)

      const ws = wsRepo.create({ name: 'Stream WS' })
      const conv = convRepo.create(ws.id, 'Abort Test')
      const controller = new AbortController()
      controller.abort()

      const chunks = []
      for await (const chunk of chatService.streamMessage(
        { workspaceId: ws.id, conversationId: conv.id, prompt: 'Hello' },
        controller.signal
      )) {
        chunks.push(chunk)
      }

      expect(chunks).toEqual([{ type: 'done' }])
      const saved = msgRepo.listByConversation(conv.id)
      expect(saved.filter((m) => m.role === 'assistant')).toHaveLength(0)
    })
  })

  describe('LM Studio local embeddings & Retriever fallback diagnostics', () => {
    it('supports LM Studio OpenAI-compatible embeddings and reports FTS5 fallback reason', async () => {
      const db = dbConn.instance
      const providerRepo = new ProviderRepository(db)
      const modelRepo = new ModelRepository(db)
      const wsRepo = new WorkspaceRepository(db)
      const srcRepo = new SourceRepository(db)
      const docRepo = new DocumentRepository(db)
      const chunkRepo = new ChunkRepository(db)
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      providerRepo.upsert({
        id: 'lmstudio',
        name: 'LM Studio',
        type: 'lmstudio',
        endpoint: 'http://127.0.0.1:1234/v1',
        enabled: true,
        isLocal: true
      })
      modelRepo.upsert(
        makeModel({
          id: 'lmstudio:text-embedding-nomic',
          providerId: 'lmstudio',
          modelId: 'text-embedding-nomic',
          displayName: 'Nomic Embed',
          source: 'local',
          capabilities: {
            chat: false,
            streaming: false,
            vision: false,
            embeddings: true,
            tools: false,
            structuredOutput: false
          }
        })
      )

      const fetchSpy = vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          data: [{ index: 0, embedding: [0.25, 0.75] }]
        })
      }))
      vi.stubGlobal('fetch', fetchSpy)

      const embeddingProvider = new LocalEmbeddingProvider(modelRepo, providerRepo)
      expect(await embeddingProvider.embed('quantum mechanics')).toEqual([0.25, 0.75])
      expect(fetchSpy).toHaveBeenCalledWith(
        'http://127.0.0.1:1234/v1/embeddings',
        expect.any(Object)
      )

      // Now simulate unavailable embeddings and verify diagnostic fallback
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new Error('ECONNREFUSED')
        })
      )
      const ws = wsRepo.create({ name: 'RAG Diag WS' })
      const src = srcRepo.create({
        id: 'src-diag',
        workspaceId: ws.id,
        name: 'notes.txt',
        type: 'txt',
        status: 'ready'
      })
      docRepo.create({ id: 'doc-diag', sourceId: src.id, textContent: 'quantum' })
      chunkRepo.insertBatch([
        {
          id: 'chunk-diag-1',
          documentId: 'doc-diag',
          sourceId: src.id,
          workspaceId: ws.id,
          chunkIndex: 0,
          content: 'quantum entanglement basics',
          createdAt: new Date().toISOString()
        }
      ])

      const retriever = new Retriever(chunkRepo, srcRepo, embeddingProvider)
      const result = await retriever.retrieveHybrid(ws.id, 'quantum')
      expect(result.mode).toBe('fts5_fallback')
      expect(result.fallbackReason).toContain('ECONNREFUSED')
      expect(result.citations).toHaveLength(1)
      expect(warnSpy).toHaveBeenCalled()
    })
  })

  describe('TestService shortened assessment warning', () => {
    it('surfaces generationWarning when malformed questions are discarded', async () => {
      const db = dbConn.instance
      const wsRepo = new WorkspaceRepository(db)
      const testRepo = new TestRepository(db)
      const srcRepo = new SourceRepository(db)
      const chunkRepo = new ChunkRepository(db)
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      const fakeGateway = {
        chat: async () => ({
          text: JSON.stringify({
            title: 'Biology Quiz',
            questions: [
              {
                type: 'mcq',
                question: 'What organelle produces ATP?',
                options: ['Mitochondria', 'Ribosome', 'Golgi', 'Nucleus'],
                correctAnswer: 'Mitochondria',
                difficulty: 'easy'
              },
              {
                type: 'mcq',
                question: 'Broken question whose answer does not match options?',
                options: ['A', 'B', 'C', 'D'],
                correctAnswer: 'NotInOptions',
                difficulty: 'easy'
              }
            ]
          }),
          modelUsed: makeModel({
            id: 'ollama:qwen3:1.7b',
            providerId: 'ollama',
            modelId: 'qwen3:1.7b',
            displayName: 'Qwen3',
            source: 'local'
          })
        })
      } as unknown as AIGateway

      const service = new TestService(testRepo, new Retriever(chunkRepo, srcRepo), fakeGateway)
      const ws = wsRepo.create({ name: 'Test WS' })
      const test = await service.generateTest({
        workspaceId: ws.id,
        topic: 'Cell Biology',
        questionCount: 3,
        difficulty: 'easy'
      })

      expect(test.questionCount).toBe(1)
      expect(test.requestedQuestionCount).toBe(3)
      expect(test.generationWarning).toContain('1 of 3')
      expect(test.generationWarning).toContain('2 malformed items discarded')
    })
  })

  describe('Error sanitization & normalization', () => {
    it('redacts secrets and normalizes categories consistently', () => {
      const raw =
        'GET https://api.example.com?key=AIzaSySecretKeyValue123456789012345 failed Authorization: Bearer sk-1234567890abcdef and AQ.FakeTestTokenValue1234567890123456'
      const sanitized = sanitizeErrorMessage(raw)
      expect(sanitized).not.toContain('AIzaSySecretKeyValue')
      expect(sanitized).not.toContain('sk-1234567890abcdef')
      expect(sanitized).not.toContain('AQ.FakeTestTokenValue')
      expect(sanitized).toContain('[REDACTED]')

      const authErr = normalizeAIError(new Error('401 Unauthorized invalid API key'), {
        providerName: 'OpenAI'
      })
      expect(authErr.category).toBe('AUTHENTICATION')
      expect(authErr.retryable).toBe(false)

      const netErr = normalizeAIError(new Error('connect ECONNREFUSED 127.0.0.1:11434'), {
        providerName: 'Ollama',
        isLocal: true
      })
      expect(netErr.category).toBe('NETWORK')
      expect(netErr.code).toBe('LOCAL_RUNTIME_UNAVAILABLE')
      expect(netErr.retryable).toBe(true)
    })
  })
})
