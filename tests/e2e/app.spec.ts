import { test, expect } from '@playwright/test'
import { _electron } from 'playwright'
import path from 'path'

const outDir = path.resolve(process.cwd(), 'out')
const mainScript = path.join(outDir, 'main', 'index.js')

let workspaceId: string | null = null

async function launchApp() {
  const electronApp = await _electron.launch({
    args: [mainScript],
    cwd: outDir,
  })
  const window = await electronApp.firstWindow()
  await window.waitForLoadState('domcontentloaded')
  return { electronApp, window }
}

test.describe('Learn&Test E2E', () => {
  test('launches and window title is Learn&Test', async () => {
    const { electronApp, window } = await launchApp()
    const title = await window.title()
    expect(title).toBe('Learn&Test')
    await electronApp.close()
  })

  test('dev server responds on localhost:5174', async () => {
    const response = await fetch('http://localhost:5174/')
    expect(response.status).toBe(200)
  })

  test('system IPC round-trip returns app info', async () => {
    const { electronApp, window } = await launchApp()
    const info = await window.evaluate(() => window.learnTest.system.getAppInfo())
    expect(info).toBeTruthy()
    expect(typeof info.version).toBe('string')
    expect(typeof info.platform).toBe('string')
    await electronApp.close()
  })

  test.describe('Workspace lifecycle', () => {
    test('creates a workspace', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({
          name: 'E2E Workspace',
          description: 'Created by Playwright',
          icon: '🧪',
          color: '#3b82f6',
        })
      )
      expect(workspace).toBeTruthy()
      expect(workspace.id).toBeTruthy()
      expect(workspace.name).toBe('E2E Workspace')
      workspaceId = workspace.id
      await electronApp.close()
    })

    test('lists workspaces and finds the created one', async () => {
      const { electronApp, window } = await launchApp()
      const workspaces = await window.evaluate(() => window.learnTest.workspace.list())
      expect(Array.isArray(workspaces)).toBe(true)
      const found = workspaces.find((w: any) => w.id === workspaceId)
      expect(found).toBeTruthy()
      expect(found.name).toBe('E2E Workspace')
      await electronApp.close()
    })

    test('updates the workspace', async () => {
      const { electronApp, window } = await launchApp()
      const updated = await window.evaluate((id) =>
        window.learnTest.workspace.update(id, { name: 'E2E Workspace Renamed' })
      , workspaceId!)
      expect(updated.name).toBe('E2E Workspace Renamed')
      await electronApp.close()
    })

    test('fetches workspace stats', async () => {
      const { electronApp, window } = await launchApp()
      const stats = await window.evaluate((id) => window.learnTest.workspace.stats(id), workspaceId!)
      expect(stats).toBeTruthy()
      expect(typeof stats.sourceCount).toBe('number')
      expect(typeof stats.conversationCount).toBe('number')
      await electronApp.close()
    })

    test('deletes the workspace', async () => {
      const { electronApp, window } = await launchApp()
      const result = await window.evaluate((id) => window.learnTest.workspace.delete(id), workspaceId!)
      expect(result).toBe(true)
      workspaceId = null
      await electronApp.close()
    })
  })

  test.describe('Source pipeline', () => {
    let createdSourceId: string | null = null

    test('lists sources for a workspace', async () => {
      const { electronApp, window } = await launchApp()
      const sources = await window.evaluate(() => window.learnTest.sources.list('__nonexistent__'))
      expect(Array.isArray(sources)).toBe(true)
      await electronApp.close()
    })

    test('imports a plain-text source via rawContent', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Source Test WS' })
      )
      const source = await window.evaluate(
        (ws) =>
          window.learnTest.sources.import({
            workspaceId: ws,
            rawContent: 'Hello from Playwright E2E test.',
            fileName: 'e2e-note.txt',
            sourceType: 'txt',
          }),
        workspace.id
      )
      expect(source).toBeTruthy()
      expect(source.id).toBeTruthy()
      expect(source.workspaceId).toBe(workspace.id)
      createdSourceId = source.id
      if (createdSourceId) {
        await window.evaluate((id) => window.learnTest.sources.delete(id), createdSourceId)
      }
      await window.evaluate((id) => window.learnTest.workspace.delete(id), workspace.id)
      await electronApp.close()
    })
  })

  test.describe('Chat lifecycle', () => {
    let workspaceIdChat: string | null = null
    let conversationId: string | null = null

    test('creates a conversation', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Chat Test WS' })
      )
      workspaceIdChat = workspace.id
      const conv = await window.evaluate(
        (ws) => window.learnTest.chat.createConversation(ws, 'E2E Chat'),
        workspace.id
      )
      expect(conv).toBeTruthy()
      expect(conv.workspaceId).toBe(workspace.id)
      conversationId = conv.id
      await electronApp.close()
    })

    test('lists conversations', async () => {
      const { electronApp, window } = await launchApp()
      const convs = await window.evaluate((ws) => window.learnTest.chat.listConversations(ws), workspaceIdChat!)
      expect(Array.isArray(convs)).toBe(true)
      expect(convs.some((c: any) => c.id === conversationId)).toBe(true)
      await electronApp.close()
    })

    test('lists messages in conversation', async () => {
      const { electronApp, window } = await launchApp()
      const messages = await window.evaluate(
        (cid) => window.learnTest.chat.listMessages(cid),
        conversationId!
      )
      expect(Array.isArray(messages)).toBe(true)
      await electronApp.close()
    })

    test('sendMessage fails without AI provider', async () => {
      const { electronApp, window } = await launchApp()
      const err = await window
        .evaluate(
          (cid, ws) =>
            window.learnTest.chat.sendMessage({
              workspaceId: ws,
              conversationId: cid,
              prompt: 'Say hello',
            }),
          conversationId!,
          workspaceIdChat!
        )
        .catch((e: any) => e)
      expect(err).toBeTruthy()
      await electronApp.close()
    })

    test('deletes conversation and workspace', async () => {
      const { electronApp, window } = await launchApp()
      await window.evaluate((cid) => window.learnTest.chat.deleteConversation(cid), conversationId!)
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspaceIdChat!)
      await electronApp.close()
    })
  })

  test.describe('Test lifecycle', () => {
    let workspaceIdTest: string | null = null
    let createdTestId: string | null = null

    test('lists tests', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Test Lifecycle WS' })
      )
      workspaceIdTest = workspace.id
      const tests = await window.evaluate((ws) => window.learnTest.tests.list(ws), workspace.id)
      expect(Array.isArray(tests)).toBe(true)
      await electronApp.close()
    })

    test('generates a test without AI provider fails', async () => {
      const { electronApp, window } = await launchApp()
      const err = await window
        .evaluate(
          (ws) =>
            window.learnTest.tests.generate({
              workspaceId: ws,
              questionCount: 2,
              difficulty: 'easy',
            }),
          workspaceIdTest!
        )
        .catch((e: any) => e)
      expect(err).toBeTruthy()
      await electronApp.close()
    })

    test('deletes workspace and cleans up', async () => {
      const { electronApp, window } = await launchApp()
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspaceIdTest!)
      await electronApp.close()
    })
  })

  test.describe('Flashcard lifecycle', () => {
    let workspaceIdFlash: string | null = null
    let createdFlashcardId: string | null = null

    test('creates a flashcard', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Flashcard Test WS' })
      )
      workspaceIdFlash = workspace.id
      const card = await window.evaluate(
        (ws) =>
          window.learnTest.flashcards.create({
            workspaceId: ws,
            front: 'What is 2+2?',
            back: '4',
            difficulty: 'easy',
          }),
        workspace.id
      )
      expect(card).toBeTruthy()
      expect(card.front).toBe('What is 2+2?')
      createdFlashcardId = card.id
      await electronApp.close()
    })

    test('lists flashcards', async () => {
      const { electronApp, window } = await launchApp()
      const cards = await window.evaluate(
        (ws) => window.learnTest.flashcards.list(ws),
        workspaceIdFlash!
      )
      expect(Array.isArray(cards)).toBe(true)
      expect(cards.some((c: any) => c.id === createdFlashcardId)).toBe(true)
      await electronApp.close()
    })

    test('reviews a flashcard', async () => {
      const { electronApp, window } = await launchApp()
      const result = await window.evaluate(
        (id) =>
          window.learnTest.flashcards.review({
            flashcardId: id,
            isCorrect: true,
          }),
        createdFlashcardId!
      )
      expect(result).toBeTruthy()
      expect(typeof result.correctCount).toBe('number')
      await electronApp.close()
    })

    test('deletes flashcard and workspace', async () => {
      const { electronApp, window } = await launchApp()
      await window.evaluate((id) => window.learnTest.flashcards.delete(id), createdFlashcardId!)
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspaceIdFlash!)
      await electronApp.close()
    })
  })

  test.describe('Notes lifecycle', () => {
    let workspaceIdNotes: string | null = null
    let createdNoteId: string | null = null

    test('creates a note', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Notes Test WS' })
      )
      workspaceIdNotes = workspace.id
      const note = await window.evaluate(
        (ws) =>
          window.learnTest.notes.create({
            workspaceId: ws,
            title: 'E2E Note',
            content: 'Hello from Playwright.',
          }),
        workspace.id
      )
      expect(note).toBeTruthy()
      expect(note.title).toBe('E2E Note')
      createdNoteId = note.id
      await electronApp.close()
    })

    test('lists notes', async () => {
      const { electronApp, window } = await launchApp()
      const notes = await window.evaluate(
        (ws) => window.learnTest.notes.list(ws),
        workspaceIdNotes!
      )
      expect(Array.isArray(notes)).toBe(true)
      expect(notes.some((n: any) => n.id === createdNoteId)).toBe(true)
      await electronApp.close()
    })

    test('updates a note', async () => {
      const { electronApp, window } = await launchApp()
      const updated = await window.evaluate(
        (id) =>
          window.learnTest.notes.update(id, {
            title: 'E2E Note Updated',
            content: 'Updated content.',
          }),
        createdNoteId!
      )
      expect(updated.title).toBe('E2E Note Updated')
      await electronApp.close()
    })

    test('deletes note and workspace', async () => {
      const { electronApp, window } = await launchApp()
      await window.evaluate((id) => window.learnTest.notes.delete(id), createdNoteId!)
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspaceIdNotes!)
      await electronApp.close()
    })
  })

  test.describe('Analytics', () => {
    test('records session and returns analytics', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Analytics WS' })
      )
      const analytics = await window.evaluate(
        (ws) => window.learnTest.analytics.getWorkspaceAnalytics(ws),
        workspace.id
      )
      expect(analytics).toBeTruthy()
      const recorded = await window.evaluate(
        (ws) => window.learnTest.analytics.recordSession(ws, 60),
        workspace.id
      )
      expect(recorded).toBeUndefined()
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspace.id)
      await electronApp.close()
    })
  })

  test.describe('Search', () => {
    test('globalSearch returns empty array for empty workspace', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Search WS' })
      )
      const results = await window.evaluate(
        (ws) => window.learnTest.search.globalSearch(ws, 'notfound'),
        workspace.id
      )
      expect(Array.isArray(results)).toBe(true)
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspace.id)
      await electronApp.close()
    })
  })

  test.describe('Export', () => {
    test('exportWorkspace returns buffer or blob', async () => {
      const { electronApp, window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Export WS' })
      )
      const exported = await window.evaluate(
        (ws) => window.learnTest.export.exportWorkspace(ws),
        workspace.id
      )
      expect(exported).toBeTruthy()
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspace.id)
      await electronApp.close()
    })
  })

  test.describe('AI provider surface', () => {
    test('listProviders returns default providers with populated endpoints', async () => {
      const { electronApp, window } = await launchApp()
      const providers = await window.evaluate(() => window.learnTest.ai.listProviders())
      expect(Array.isArray(providers)).toBe(true)
      const ids = providers.map((p: any) => p.id)
      expect(ids).toContain('anthropic')
      expect(ids).toContain('openai')
      expect(ids).toContain('gemini')
      expect(ids).toContain('openrouter')
      expect(ids).toContain('ollama')

      const gemini = providers.find((p: any) => p.id === 'gemini')
      expect(gemini?.endpoint).toContain('googleapis.com')

      const anthropic = providers.find((p: any) => p.id === 'anthropic')
      expect(anthropic?.endpoint).toContain('api.anthropic.com')

      const openai = providers.find((p: any) => p.id === 'openai')
      expect(openai?.endpoint).toContain('api.openai.com')

      const openrouter = providers.find((p: any) => p.id === 'openrouter')
      expect(openrouter?.endpoint).toContain('openrouter.ai')

      await electronApp.close()
    })

    test('getPrivacyMode returns a boolean', async () => {
      const { electronApp, window } = await launchApp()
      const mode = await window.evaluate(() => window.learnTest.ai.getPrivacyMode())
      expect(typeof mode).toBe('boolean')
      await electronApp.close()
    })

    test('setPrivacyMode round-trip', async () => {
      const { electronApp, window } = await launchApp()
      await window.evaluate(() => window.learnTest.ai.setPrivacyMode(true))
      const after = await window.evaluate(() => window.learnTest.ai.getPrivacyMode())
      expect(after).toBe(true)
      await window.evaluate(() => window.learnTest.ai.setPrivacyMode(false))
      await electronApp.close()
    })

    test('listModels returns an array', async () => {
      const { electronApp, window } = await launchApp()
      const models = await window.evaluate(() => window.learnTest.ai.listModels())
      expect(Array.isArray(models)).toBe(true)
      await electronApp.close()
    })

    test('detectLocalModels returns an array', async () => {
      const { electronApp, window } = await launchApp()
      const detected = await window.evaluate(() => window.learnTest.ai.detectLocalModels())
      expect(Array.isArray(detected)).toBe(true)
      await electronApp.close()
    })
  })
})
