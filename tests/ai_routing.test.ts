import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import path from 'path'
import os from 'os'
import fs from 'fs'
import { DatabaseConnection } from '../src/main/database/connection'
import { ProviderRepository } from '../src/main/database/repositories/ProviderRepository'
import { ModelRepository } from '../src/main/database/repositories/ModelRepository'
import { CredentialRepository } from '../src/main/database/repositories/CredentialRepository'
import { SettingsRepository } from '../src/main/database/repositories/SettingsRepository'
import { CredentialStorage } from '../src/main/security/credentialStorage'
import { ProviderRegistry } from '../src/main/ai/ProviderRegistry'
import { ModelRouter } from '../src/main/ai/ModelRouter'

describe('AI Provider Registry & Privacy Model Router', () => {
  let dbConn: DatabaseConnection
  let tempDir: string

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learntest-ai-'))
    const migrationsDir = path.resolve(__dirname, '../migrations')
    dbConn = new DatabaseConnection(':memory:', migrationsDir)
  })

  afterEach(() => {
    dbConn.close()
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('enforces Local-Only Privacy Mode and prevents cloud model leakage (Rule 14)', () => {
    const db = dbConn.instance
    const providerRepo = new ProviderRepository(db)
    const modelRepo = new ModelRepository(db)
    const credRepo = new CredentialRepository(db)
    const settingsRepo = new SettingsRepository(db)
    const credStorage = new CredentialStorage(tempDir)
    const registry = new ProviderRegistry()

    const router = new ModelRouter(
      registry,
      modelRepo,
      providerRepo,
      credRepo,
      settingsRepo,
      credStorage
    )

    providerRepo.upsert({
      id: 'openai',
      name: 'OpenAI',
      type: 'openai',
      enabled: true,
      isLocal: false
    })

    providerRepo.upsert({
      id: 'ollama',
      name: 'Ollama',
      type: 'ollama',
      enabled: true,
      isLocal: true
    })

    // Register 1 cloud model and 1 local model
    modelRepo.upsert({
      id: 'openai:gpt-4o',
      providerId: 'openai',
      modelId: 'gpt-4o',
      displayName: 'GPT-4o',
      source: 'cloud',
      capabilities: {
        chat: true,
        streaming: true,
        vision: true,
        embeddings: false,
        tools: true,
        structuredOutput: true
      },
      available: true
    })

    modelRepo.upsert({
      id: 'ollama:llama3.2',
      providerId: 'ollama',
      modelId: 'llama3.2',
      displayName: 'Llama 3.2 (Local)',
      source: 'local',
      capabilities: {
        chat: true,
        streaming: true,
        vision: false,
        embeddings: true,
        tools: false,
        structuredOutput: true
      },
      available: true
    })

    // 1. In standard mode, routing to cloud model works
    settingsRepo.setBoolean('privacy_local_only', false)
    const targetCloud = router.resolve('openai:gpt-4o')
    expect(targetCloud.model.id).toBe('openai:gpt-4o')
    expect(targetCloud.provider.id).toBe('openai')

    // 2. Enable Local-Only Privacy Mode
    settingsRepo.setBoolean('privacy_local_only', true)

    // Attempting to route to a cloud model MUST throw security error
    expect(() => router.resolve('openai:gpt-4o')).toThrowError(
      /Local-Only Privacy Mode/i
    )

    // Routing without explicit model MUST select the local model
    const targetAuto = router.resolve()
    expect(targetAuto.model.id).toBe('ollama:llama3.2')
    expect(targetAuto.model.source).toBe('local')

    // Explicit local model route succeeds
    const targetLocal = router.resolve('ollama:llama3.2')
    expect(targetLocal.model.id).toBe('ollama:llama3.2')
  })
})
