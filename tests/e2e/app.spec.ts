import { test, expect } from '@playwright/test'
import { _electron, type ElectronApplication } from 'playwright'
import fs from 'fs'
import os from 'os'
import path from 'path'

const outDir = path.resolve(process.cwd(), 'out')
const mainScript = path.join(outDir, 'main', 'index.js')
let userDataDir: string
const launchedApps: ElectronApplication[] = []

let workspaceId: string | null = null

test.beforeAll(() => {
  if (!fs.existsSync(mainScript)) {
    throw new Error('Production build missing. Run `pnpm build` before `pnpm test:e2e`.')
  }
  userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learntest-e2e-'))
})

test.afterEach(async () => {
  while (launchedApps.length > 0) {
    const app = launchedApps.pop()!
    try {
      await app.close()
    } catch {
      // Already closed
    }
  }
})

test.afterAll(() => {
  if (userDataDir && fs.existsSync(userDataDir)) {
    fs.rmSync(userDataDir, { recursive: true, force: true })
  }
})

async function launchApp() {
  const electronApp = await _electron.launch({
    args: [mainScript],
    cwd: outDir,
    env: {
      ...process.env,
      LEARNTEST_USER_DATA_DIR: userDataDir,
      LEARNTEST_DISABLE_LOCAL_DISCOVERY: '1',
    },
  })
  launchedApps.push(electronApp)
  const window = await electronApp.firstWindow()
  await window.waitForLoadState('domcontentloaded')
  await window.getByText('Sources & Reference Library').waitFor({ state: 'visible' })
  return { electronApp, window }
}

test.describe('Learn&Test E2E', () => {
  test('launches and window title is Learn&Test', async () => {
    const { window } = await launchApp()
    const title = await window.title()
    expect(title).toBe('Learn&Test')
  })

  test('renders the application shell and seeds a default workspace', async () => {
    const { window } = await launchApp()
    await expect(window.getByRole('heading', { name: 'Sources & Reference Library' })).toBeVisible()
    const logo = window.locator('img[alt="Learn & Test logo"]')
    await expect(logo).toBeVisible()
    const loaded = await logo.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)
    expect(loaded).toBe(true)
    const workspaces = await window.evaluate(() => window.learnTest.workspace.list())
    expect(workspaces.length).toBeGreaterThan(0)
  })

  test('system IPC round-trip returns app info', async () => {
    const { window } = await launchApp()
    const info = await window.evaluate(() => window.learnTest.system.getAppInfo())
    expect(info).toBeTruthy()
    expect(typeof info.version).toBe('string')
    expect(typeof info.platform).toBe('string')
  })

  test.describe('Workspace lifecycle', () => {
    test('creates a workspace', async () => {
      const { window } = await launchApp()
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
    })

    test('lists workspaces and finds the created one', async () => {
      const { window } = await launchApp()
      const workspaces = await window.evaluate(() => window.learnTest.workspace.list())
      expect(Array.isArray(workspaces)).toBe(true)
      const found = workspaces.find((w: any) => w.id === workspaceId)
      expect(found).toBeTruthy()
      expect(found.name).toBe('E2E Workspace')
    })

    test('updates the workspace', async () => {
      const { window } = await launchApp()
      const updated = await window.evaluate((id) =>
        window.learnTest.workspace.update(id, { name: 'E2E Workspace Renamed' })
      , workspaceId!)
      expect(updated.name).toBe('E2E Workspace Renamed')
    })

    test('fetches workspace stats', async () => {
      const { window } = await launchApp()
      const stats = await window.evaluate((id) => window.learnTest.workspace.stats(id), workspaceId!)
      expect(stats).toBeTruthy()
      expect(typeof stats.sourceCount).toBe('number')
      expect(typeof stats.conversationCount).toBe('number')
    })

    test('deletes the workspace', async () => {
      const { window } = await launchApp()
      const result = await window.evaluate((id) => window.learnTest.workspace.delete(id), workspaceId!)
      expect(result).toBe(true)
      workspaceId = null
    })
  })

  test.describe('Source pipeline', () => {
    let createdSourceId: string | null = null

    test('lists sources for a workspace', async () => {
      const { window } = await launchApp()
      const sources = await window.evaluate(() => window.learnTest.sources.list('__nonexistent__'))
      expect(Array.isArray(sources)).toBe(true)
    })

    test('imports a plain-text source via rawContent', async () => {
      const { window } = await launchApp()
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
    })
  })

  test.describe('Chat lifecycle', () => {
    let workspaceIdChat: string | null = null
    let conversationId: string | null = null

    test('creates a conversation', async () => {
      const { window } = await launchApp()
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
    })

    test('lists conversations', async () => {
      const { window } = await launchApp()
      const convs = await window.evaluate((ws) => window.learnTest.chat.listConversations(ws), workspaceIdChat!)
      expect(Array.isArray(convs)).toBe(true)
      expect(convs.some((c: any) => c.id === conversationId)).toBe(true)
    })

    test('lists messages in conversation', async () => {
      const { window } = await launchApp()
      const messages = await window.evaluate(
        (cid) => window.learnTest.chat.listMessages(cid),
        conversationId!
      )
      expect(Array.isArray(messages)).toBe(true)
    })

    test('sendMessage fails without AI provider', async () => {
      const { window } = await launchApp()
      const err = await window
        .evaluate(
          ({ cid, ws }) =>
            window.learnTest.chat.sendMessage({
              workspaceId: ws,
              conversationId: cid,
              prompt: 'Say hello',
            }),
          { cid: conversationId!, ws: workspaceIdChat! }
        )
        .catch((e: any) => e)
      expect(String(err)).toContain('No AI model configured')
    })

    test('deletes conversation and workspace', async () => {
      const { window } = await launchApp()
      await window.evaluate((cid) => window.learnTest.chat.deleteConversation(cid), conversationId!)
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspaceIdChat!)
    })
  })

  test.describe('Test lifecycle', () => {
    let workspaceIdTest: string | null = null
    let createdTestId: string | null = null

    test('lists tests', async () => {
      const { window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Test Lifecycle WS' })
      )
      workspaceIdTest = workspace.id
      const tests = await window.evaluate((ws) => window.learnTest.tests.list(ws), workspace.id)
      expect(Array.isArray(tests)).toBe(true)
    })

    test('generates a test without AI provider fails', async () => {
      const { window } = await launchApp()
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
      expect(String(err)).toContain('No AI model configured')
    })

    test('deletes workspace and cleans up', async () => {
      const { window } = await launchApp()
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspaceIdTest!)
    })
  })

  test.describe('Flashcard lifecycle', () => {
    let workspaceIdFlash: string | null = null
    let createdFlashcardId: string | null = null

    test('creates a flashcard', async () => {
      const { window } = await launchApp()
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
    })

    test('lists flashcards', async () => {
      const { window } = await launchApp()
      const cards = await window.evaluate(
        (ws) => window.learnTest.flashcards.list(ws),
        workspaceIdFlash!
      )
      expect(Array.isArray(cards)).toBe(true)
      expect(cards.some((c: any) => c.id === createdFlashcardId)).toBe(true)
    })

    test('reviews a flashcard', async () => {
      const { window } = await launchApp()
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
    })

    test('deletes flashcard and workspace', async () => {
      const { window } = await launchApp()
      await window.evaluate((id) => window.learnTest.flashcards.delete(id), createdFlashcardId!)
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspaceIdFlash!)
    })
  })

  test.describe('Notes lifecycle', () => {
    let workspaceIdNotes: string | null = null
    let createdNoteId: string | null = null

    test('creates a note', async () => {
      const { window } = await launchApp()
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
    })

    test('lists notes', async () => {
      const { window } = await launchApp()
      const notes = await window.evaluate(
        (ws) => window.learnTest.notes.list(ws),
        workspaceIdNotes!
      )
      expect(Array.isArray(notes)).toBe(true)
      expect(notes.some((n: any) => n.id === createdNoteId)).toBe(true)
    })

    test('updates a note', async () => {
      const { window } = await launchApp()
      const updated = await window.evaluate(
        (id) =>
          window.learnTest.notes.update(id, {
            title: 'E2E Note Updated',
            content: 'Updated content.',
          }),
        createdNoteId!
      )
      expect(updated.title).toBe('E2E Note Updated')
    })

    test('deletes note and workspace', async () => {
      const { window } = await launchApp()
      await window.evaluate((id) => window.learnTest.notes.delete(id), createdNoteId!)
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspaceIdNotes!)
    })
  })

  test.describe('Analytics', () => {
    test('records session and returns analytics', async () => {
      const { window } = await launchApp()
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
    })
  })

  test.describe('Search', () => {
    test('globalSearch returns empty array for empty workspace', async () => {
      const { window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Search WS' })
      )
      const results = await window.evaluate(
        (ws) => window.learnTest.search.globalSearch(ws, 'notfound'),
        workspace.id
      )
      expect(Array.isArray(results)).toBe(true)
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspace.id)
    })
  })

  test.describe('Export', () => {
    test('exportWorkspace returns buffer or blob', async () => {
      const { window } = await launchApp()
      const workspace = await window.evaluate(() =>
        window.learnTest.workspace.create({ name: 'Export WS' })
      )
      const exported = await window.evaluate(
        (ws) => window.learnTest.export.exportWorkspace(ws),
        workspace.id
      )
      expect(exported).toBeTruthy()
      await window.evaluate((ws) => window.learnTest.workspace.delete(ws), workspace.id)
    })
  })

  test.describe('AI provider surface', () => {
    test('listProviders returns default providers with populated endpoints', async () => {
      const { window } = await launchApp()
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

    })

    test('getPrivacyMode returns a boolean', async () => {
      const { window } = await launchApp()
      const mode = await window.evaluate(() => window.learnTest.ai.getPrivacyMode())
      expect(typeof mode).toBe('boolean')
    })

    test('setPrivacyMode round-trip', async () => {
      const { window } = await launchApp()
      await window.evaluate(() => window.learnTest.ai.setPrivacyMode(true))
      const after = await window.evaluate(() => window.learnTest.ai.getPrivacyMode())
      expect(after).toBe(true)
      await window.evaluate(() => window.learnTest.ai.setPrivacyMode(false))
    })

    test('listModels returns an array', async () => {
      const { window } = await launchApp()
      const models = await window.evaluate(() => window.learnTest.ai.listModels())
      expect(Array.isArray(models)).toBe(true)
    })

    test('detectLocalModels returns an array', async () => {
      const { window } = await launchApp()
      const detected = await window.evaluate(() => window.learnTest.ai.detectLocalModels())
      expect(Array.isArray(detected)).toBe(true)
    })
  })

  test.describe('UI core learning loop', () => {
    test('creates a workspace, imports text, and searches indexed content through the UI', async () => {
      const { window } = await launchApp()

      await window.locator('button[title="Switch active workspace"]').click()
      await window.getByText('Workspace Registry').waitFor({ state: 'visible' })
      await window.getByRole('button', { name: 'New Corpus' }).click()
      await window.getByPlaceholder('e.g., Computer Architecture, Biochemistry, Constitutional Law')
        .fill('E2E UI Workspace')
      await window.getByRole('button', { name: 'Create', exact: true }).click()
      await window.getByRole('button', { name: 'Close dialog' }).click()
      await window.getByText('E2E UI Workspace').first().waitFor({ state: 'visible' })

      await window.getByRole('button', { name: 'Paste Text' }).click()
      await window.getByPlaceholder('e.g. Chapter_3_Notes.txt').fill('e2e-source.txt')
      await window.getByPlaceholder('Paste reference text or study notes here...')
        .fill('Photosynthesis converts sunlight into chemical energy inside chloroplasts.')
      await window.getByRole('button', { name: 'Index Source' }).click()

      await window.getByText('e2e-source.txt').first().waitFor({ state: 'visible' })
      await window.getByText('Ready', { exact: true }).waitFor({ state: 'visible', timeout: 10000 })

      const workspaces = await window.evaluate(() => window.learnTest.workspace.list())
      const ws = workspaces.find((w: any) => w.name === 'E2E UI Workspace')
      expect(ws).toBeTruthy()

      const sources = await window.evaluate((id) => window.learnTest.sources.list(id), ws.id)
      expect(sources).toHaveLength(1)
      expect(sources[0].status).toBe('ready')
      expect(sources[0].chunkCount).toBeGreaterThan(0)

      const results = await window.evaluate(
        ([id, q]) => window.learnTest.search.globalSearch(id, q),
        [ws.id, 'e2e-source'] as [string, string]
      )
      expect(results.some((r: any) => r.type === 'source' && r.title === 'e2e-source.txt')).toBe(true)
    })

    test('renders note preview safely without executing embedded HTML', async () => {
      const { window } = await launchApp()
      const workspaces = await window.evaluate(() => window.learnTest.workspace.list())
      const wsId = workspaces[0].id

      await window.evaluate((ws) =>
        window.learnTest.notes.create({
          workspaceId: ws,
          title: 'Preview Security Note',
          content: '<img src=x onerror="window.__xssExecuted = true">\n**safe bold**'
        }),
        wsId
      )

      await window.getByRole('button', { name: /Study Notes/ }).click()
      await window.getByText('Preview Security Note').click()
      await window.getByRole('button', { name: 'Preview' }).click()

      await window.getByText('safe bold', { exact: true }).waitFor({ state: 'visible' })
      expect(await window.evaluate(() => (window as any).__xssExecuted)).toBeUndefined()
      expect(await window.locator('main img').count()).toBe(0)
      await expect(window.getByText('<img src=x onerror="window.__xssExecuted = true">')).toBeVisible()
    })

    test('shows an actionable error when generating a test without a configured model', async () => {
      const { window } = await launchApp()
      await window.getByRole('button', { name: /Examination Desk/ }).click()
      await window.getByRole('button', { name: 'New Assessment' }).click()
      await window.getByPlaceholder('e.g. Memory Management, Organic Reactions, Constitutional Law')
        .fill('General Knowledge')
      await window.getByRole('button', { name: 'Compile Exam' }).click()
      await window.getByText(/No AI model configured/i)
        .first()
        .waitFor({ state: 'visible', timeout: 10000 })
    })

    test('creates a project troubleshooting investigation and saves its outcome', async () => {
      const { window } = await launchApp()
      const workspace = (await window.evaluate(() => window.learnTest.workspace.list()))[0]

      await window.getByRole('button', { name: 'Inquiry & Citations' }).click()
      await window.getByRole('tab', { name: 'Troubleshoot' }).click()
      await window.getByRole('button', { name: 'New', exact: true }).click()
      await window.getByLabel('Investigation title').fill('E2E build dependency issue')
      await window.getByLabel('What problem are you seeing?')
        .fill('The build reports a missing class after a dependency update.')
      await window.getByLabel('What did you expect?')
        .fill('The project should compile successfully.')
      await window.getByLabel('What happened instead?')
        .fill('Compilation stops with a missing class error.')
      await window.getByRole('button', { name: 'Save and diagnose' }).click()

      await expect(window.getByRole('heading', { name: 'E2E build dependency issue' }))
        .toBeVisible()
      await window.getByLabel('Status').selectOption('resolved')
      await window.getByLabel('What did you try, and what happened?')
        .fill('Checked the dependency versions and rebuilt.')
      await window.getByRole('button', { name: 'Save progress' }).click()

      const saved = await window.evaluate((workspaceId) =>
        window.learnTest.troubleshooting.list(workspaceId),
      workspace.id)
      const record = saved.find((item: any) => item.title === 'E2E build dependency issue')
      expect(record).toBeTruthy()
      expect(record.status).toBe('resolved')
      expect(record.outcome).toContain('Checked the dependency versions')
      await window.evaluate(
        ([id, workspaceId]) => window.learnTest.troubleshooting.delete(id, workspaceId),
        [record.id, workspace.id] as [string, string]
      )
    })
  })
})
