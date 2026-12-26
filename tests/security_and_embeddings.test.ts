import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { DatabaseConnection } from '../src/main/database/connection'
import { WorkspaceRepository } from '../src/main/database/repositories/WorkspaceRepository'
import { SourceRepository } from '../src/main/database/repositories/SourceRepository'
import { DocumentRepository } from '../src/main/database/repositories/DocumentRepository'
import { ChunkRepository } from '../src/main/database/repositories/ChunkRepository'
import { ModelRepository } from '../src/main/database/repositories/ModelRepository'
import { ProviderRepository } from '../src/main/database/repositories/ProviderRepository'
import { ParserRegistry } from '../src/main/rag/parsers/ParserRegistry'
import { DocumentChunker } from '../src/main/rag/chunker'
import { SourceService } from '../src/main/services/SourceService'
import { Retriever } from '../src/main/rag/retriever'
import { FileImportAuthorization } from '../src/main/security/fileImportAuthorization'
import { LocalEmbeddingProvider } from '../src/main/rag/embeddings/LocalEmbeddingProvider'
import { OllamaAdapter } from '../src/main/ai/adapters/OllamaAdapter'
import type { EmbeddingProvider } from '../src/main/rag/embeddings/EmbeddingProvider'

describe('File import authorization and hybrid retrieval', () => {
  let tmpDir: string
  let dbConn: DatabaseConnection
  let wsRepo: WorkspaceRepository
  let srcRepo: SourceRepository
  let docRepo: DocumentRepository
  let chunkRepo: ChunkRepository
  let approvals: FileImportAuthorization
  let sourceService: SourceService

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learntest-sec-test-'))
    dbConn = new DatabaseConnection(':memory:', path.resolve(__dirname, '../migrations'))
    wsRepo = new WorkspaceRepository(dbConn.instance)
    srcRepo = new SourceRepository(dbConn.instance)
    docRepo = new DocumentRepository(dbConn.instance)
    chunkRepo = new ChunkRepository(dbConn.instance)
    approvals = new FileImportAuthorization()
    sourceService = new SourceService(
      srcRepo,
      docRepo,
      chunkRepo,
      new ParserRegistry(),
      new DocumentChunker(),
      tmpDir,
      approvals
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    dbConn.close()
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('grants single-use, expiring approvals only for dialog-selected paths', () => {
    const sample = path.join(tmpDir, 'chapter.txt')
    expect(approvals.consume(sample)).toBe(false)

    approvals.approve(sample)
    expect(approvals.consume(sample)).toBe(true)
    expect(approvals.consume(sample)).toBe(false)

    const expired = new FileImportAuthorization(10)
    expired.approve(sample)
    const createdAt = Date.now()
    while (Date.now() - createdAt < 15) {
      // Wait for TTL to elapse
    }
    expect(expired.consume(sample)).toBe(false)
  })

  it('rejects unapproved filePath imports and accepts approved ones', async () => {
    const ws = wsRepo.create({ name: 'Import Security' })
    const sample = path.join(tmpDir, 'lecture.txt')
    fs.writeFileSync(sample, 'Photosynthesis converts light into chemical energy.')

    await expect(
      sourceService.importSource({
        workspaceId: ws.id,
        filePath: sample,
        fileName: 'lecture.txt',
        sourceType: 'txt'
      })
    ).rejects.toMatchObject({ category: 'SECURITY' })
    expect(srcRepo.list(ws.id)).toHaveLength(0)

    approvals.approve(sample)
    const source = await sourceService.importSource({
      workspaceId: ws.id,
      filePath: sample,
      fileName: 'lecture.txt',
      sourceType: 'txt'
    })
    expect(source.name).toBe('lecture.txt')
    expect(fs.existsSync(source.storedPath!)).toBe(true)
  })

  it('resolves local embeddings only from models with the embeddings capability', async () => {
    const modelRepo = new ModelRepository(dbConn.instance)
    const providerRepo = new ProviderRepository(dbConn.instance)
    providerRepo.upsert({
      id: 'ollama',
      name: 'Ollama',
      type: 'ollama',
      endpoint: 'http://127.0.0.1:11434',
      enabled: true,
      isLocal: true
    })

    const provider = new LocalEmbeddingProvider(modelRepo, providerRepo)
    await expect(provider.embed('test')).rejects.toThrow('No local embedding model')

    modelRepo.upsertBatch([
      {
        id: 'ollama:qwen3:1.7b',
        providerId: 'ollama',
        modelId: 'qwen3:1.7b',
        displayName: 'qwen3:1.7b (Local)',
        source: 'local',
        capabilities: {
          chat: true,
          streaming: true,
          vision: false,
          embeddings: false,
          tools: false,
          structuredOutput: true
        },
        available: true
      }
    ])
    await expect(provider.embed('test')).rejects.toThrow('No local embedding model')

    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(url)
        const body = JSON.parse(String(init?.body || '{}')) as { prompt?: string }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            embedding: body.prompt === 'alpha' ? [1, 0] : [0, 1]
          })
        }
      })
    )

    modelRepo.upsertBatch([
      {
        id: 'ollama:nomic-embed-text',
        providerId: 'ollama',
        modelId: 'nomic-embed-text',
        displayName: 'nomic-embed-text (Local)',
        source: 'local',
        capabilities: {
          chat: false,
          streaming: false,
          vision: false,
          embeddings: true,
          tools: false,
          structuredOutput: false
        },
        available: true
      }
    ])

    expect(await provider.embed('alpha')).toEqual([1, 0])
    expect(calls[0]).toContain('/api/embeddings')
    expect(calls[0]).toBeTruthy()
  })

  it('marks only embedding models with the embeddings capability in OllamaAdapter', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          models: [{ name: 'qwen3:1.7b' }, { name: 'nomic-embed-text:latest' }]
        })
      }))
    )

    const models = await new OllamaAdapter().listModels({ endpoint: null })
    expect(models.find((m) => m.modelId === 'qwen3:1.7b')?.capabilities.embeddings).toBe(false)
    expect(
      models.find((m) => m.modelId === 'nomic-embed-text:latest')?.capabilities.embeddings
    ).toBe(true)
  })

  it('re-ranks candidate chunks with embeddings and falls back to FTS5 on failure', async () => {
    const ws = wsRepo.create({ name: 'Hybrid WS' })
    const src = srcRepo.create({
      id: 'src-hybrid',
      workspaceId: ws.id,
      name: 'textbook.txt',
      type: 'txt',
      status: 'ready'
    })
    docRepo.create({ id: 'doc-hybrid', sourceId: src.id, textContent: 'content' })
    chunkRepo.insertBatch([
      {
        id: 'chunk-a',
        documentId: 'doc-hybrid',
        sourceId: src.id,
        workspaceId: ws.id,
        chunkIndex: 0,
        content: 'alpha alpha alpha',
        createdAt: new Date().toISOString()
      },
      {
        id: 'chunk-b',
        documentId: 'doc-hybrid',
        sourceId: src.id,
        workspaceId: ws.id,
        chunkIndex: 1,
        content: 'beta beta beta',
        createdAt: new Date().toISOString()
      }
    ])

    const fakeEmbeddings: EmbeddingProvider = {
      id: 'fake',
      name: 'Fake',
      embed: async (text) => (text.includes('beta') ? [0, 1] : [1, 0]),
      embedBatch: async (texts) => texts.map((t) => (t.includes('beta') ? [0, 1] : [1, 0]))
    }
    const retriever = new Retriever(chunkRepo, srcRepo, fakeEmbeddings)
    const ranked = await retriever.retrieveHybrid(ws.id, 'beta')
    expect(ranked.citations[0].chunkId).toBe('chunk-b')

    const failingEmbeddings: EmbeddingProvider = {
      id: 'failing',
      name: 'Failing',
      embed: async () => {
        throw new Error('unavailable')
      },
      embedBatch: async () => {
        throw new Error('unavailable')
      }
    }
    const fallbackRetriever = new Retriever(chunkRepo, srcRepo, failingEmbeddings)
    const fallback = await fallbackRetriever.retrieveHybrid(ws.id, 'beta')
    expect(fallback.citations.length).toBeGreaterThan(0)
    expect(fallback.formattedContext).toContain('BEGIN RETRIEVED REFERENCE MATERIAL')
  })
})
