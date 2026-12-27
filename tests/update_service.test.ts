import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DatabaseConnection } from '../src/main/database/connection'
import { SettingsRepository } from '../src/main/database/repositories/SettingsRepository'
import {
  UpdateService,
  isAllowedReleaseUrl,
  isNewerVersion,
  selectDesktopAssetUrl
} from '../src/main/services/UpdateService'

const tempDirs: string[] = []

function makeSettingsRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'learntest-update-'))
  tempDirs.push(dir)
  const db = new DatabaseConnection(path.join(dir, 'test.sqlite')).instance
  return new SettingsRepository(db)
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

describe('UpdateService', () => {
  it('compares semantic versions accurately', () => {
    expect(isNewerVersion('1.0.0', '1.0.1')).toBe(true)
    expect(isNewerVersion('1.0.0', 'v1.2.0')).toBe(true)
    expect(isNewerVersion('1.2.0', '2.0.0')).toBe(true)
    expect(isNewerVersion('1.0.0', '1.0.0')).toBe(false)
    expect(isNewerVersion('1.5.0', '1.4.9')).toBe(false)
    expect(isNewerVersion('1.0.0', 'invalid')).toBe(false)
  })

  it('restricts external release URLs to the official GitHub repo over HTTPS', () => {
    expect(
      isAllowedReleaseUrl('https://github.com/Frictionalfor/Learn-Test/releases/tag/v1.1.0')
    ).toBe(true)
    expect(isAllowedReleaseUrl('http://github.com/Frictionalfor/Learn-Test/releases')).toBe(false)
    expect(isAllowedReleaseUrl('https://evil.example/malware.exe')).toBe(false)
  })

  it('detects newer release, persists dismissal, and falls back safely on error', async () => {
    const repo = makeSettingsRepo()
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tag_name: 'v1.2.0',
        html_url: 'https://github.com/Frictionalfor/Learn-Test/releases/tag/v1.2.0',
        body: 'Bug fixes and faster sync.',
        draft: false,
        prerelease: false
      })
    }) as unknown as typeof fetch

    const service = new UpdateService('1.0.0', repo, mockFetch)
    const first = await service.checkForUpdates()
    expect(first.updateAvailable).toBe(true)
    expect(first.latestVersion).toBe('1.2.0')
    expect(first.dismissed).toBe(false)

    service.dismissVersion('v1.2.0')
    const second = await service.checkForUpdates()
    expect(second.dismissed).toBe(true)

    const offlineFetch = vi.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch
    const offlineService = new UpdateService('1.0.0', repo, offlineFetch)
    const offline = await offlineService.checkForUpdates()
    expect(offline.updateAvailable).toBe(false)
  })

  it('selects matching platform installer asset and rejects untrusted hosts', () => {
    const assets = [
      {
        name: 'LearnAndTest-26.0.1-x64.AppImage',
        browser_download_url: 'https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-26.0.1-x64.AppImage'
      },
      {
        name: 'LearnAndTest-Setup-26.0.1-x64.exe',
        browser_download_url: 'https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-Setup-26.0.1-x64.exe'
      },
      {
        name: 'LearnAndTest-26.0.1-arm64.dmg',
        browser_download_url: 'https://evil.example/LearnAndTest-26.0.1-arm64.dmg'
      }
    ]
    expect(selectDesktopAssetUrl(assets, 'linux', 'x64')).toContain('AppImage')
    expect(selectDesktopAssetUrl(assets, 'win32', 'x64')).toContain('.exe')
    expect(selectDesktopAssetUrl(assets, 'darwin', 'arm64')).toBeNull()
  })

  it('recognizes v26.0.1 as newer than 1.0.0 and equal to 26.0.1', () => {
    expect(isNewerVersion('1.0.0', 'v26.0.1')).toBe(true)
    expect(isNewerVersion('26.0.1', 'v26.0.1')).toBe(false)
    expect(isNewerVersion('26.0.1', '26.0.2')).toBe(true)
  })
})
