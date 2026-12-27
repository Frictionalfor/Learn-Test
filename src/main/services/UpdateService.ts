import type { SettingsRepository } from '../database/repositories/SettingsRepository'
import type { AppUpdateInfo } from '@shared/types/update'

const REPO_API_URL = 'https://api.github.com/repos/Frictionalfor/Learn-Test/releases/latest'
const ALLOWED_RELEASE_PREFIX = 'https://github.com/Frictionalfor/Learn-Test/'
const SETTING_DISMISSED_VERSION = 'updates.dismissedVersion'
const REQUEST_TIMEOUT_MS = 8000

function parseSemver(raw: string): [number, number, number] | null {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0]
  const parts = cleaned.split('.')
  if (parts.length < 2 || parts.length > 3) return null
  const nums = parts.map((p) => Number(p))
  if (nums.some((n) => !Number.isInteger(n) || n < 0)) return null
  return [nums[0], nums[1], nums[2] ?? 0]
}

export function isNewerVersion(current: string, candidate: string): boolean {
  const a = parseSemver(current)
  const b = parseSemver(candidate)
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) {
    if (b[i] > a[i]) return true
    if (b[i] < a[i]) return false
  }
  return false
}

export function isAllowedReleaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && parsed.href.startsWith(ALLOWED_RELEASE_PREFIX)
  } catch {
    return false
  }
}


export interface ReleaseAsset {
  name?: string
  browser_download_url?: string
}

export function selectDesktopAssetUrl(
  assets: ReleaseAsset[] | undefined,
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): string | null {
  if (!Array.isArray(assets) || assets.length === 0) return null
  const match = assets.find((asset) => {
    const name = (asset.name ?? '').toLowerCase()
    const url = asset.browser_download_url ?? ''
    if (!isAllowedReleaseUrl(url)) return false
    if (platform === 'linux') return name.endsWith('.appimage')
    if (platform === 'win32') return name.endsWith('.exe')
    if (platform === 'darwin') {
      return name.endsWith('.dmg') && (name.includes(arch) || !name.includes('x64') && !name.includes('arm64'))
    }
    return false
  })
  return match?.browser_download_url ?? null
}

export class UpdateService {
  private lastResult: AppUpdateInfo | null = null

  constructor(
    private currentVersion: string,
    private settingsRepo: SettingsRepository,
    private fetchFn: typeof fetch = fetch
  ) {}

  getDismissedVersion(): string | null {
    return this.settingsRepo.get(SETTING_DISMISSED_VERSION)
  }

  dismissVersion(version: string): void {
    const normalized = version.trim().replace(/^v/i, '')
    if (!normalized) return
    this.settingsRepo.set(SETTING_DISMISSED_VERSION, normalized)
    if (this.lastResult) {
      this.lastResult = { ...this.lastResult, dismissed: true }
    }
  }

  async checkForUpdates(ignoreDismissed = false): Promise<AppUpdateInfo> {
    const checkedAt = new Date().toISOString()
    const fallback: AppUpdateInfo = {
      currentVersion: this.currentVersion,
      latestVersion: this.currentVersion,
      updateAvailable: false,
      dismissed: false,
      releaseUrl: `${ALLOWED_RELEASE_PREFIX}releases`,
      releaseNotes: '',
      checkedAt
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

    try {
      const res = await this.fetchFn(REPO_API_URL, {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': `LearnAndTest/${this.currentVersion}`
        },
        signal: controller.signal
      })

      if (!res.ok) {
        this.lastResult = fallback
        return fallback
      }

      const data = (await res.json()) as {
        tag_name?: string
        html_url?: string
        body?: string
        draft?: boolean
        prerelease?: boolean
        assets?: ReleaseAsset[]
      }

      if (data.draft || data.prerelease || typeof data.tag_name !== 'string') {
        this.lastResult = fallback
        return fallback
      }

      const latestVersion = data.tag_name.trim().replace(/^v/i, '')
      const updateAvailable = isNewerVersion(this.currentVersion, latestVersion)
      const assetUrl = selectDesktopAssetUrl(data.assets)
      const releaseUrl =
        assetUrl ??
        (typeof data.html_url === 'string' && isAllowedReleaseUrl(data.html_url)
          ? data.html_url
          : `${ALLOWED_RELEASE_PREFIX}releases`)
      const dismissed =
        !ignoreDismissed && this.getDismissedVersion() === latestVersion
      const releaseNotes =
        typeof data.body === 'string' ? data.body.trim().slice(0, 480) : ''

      const info: AppUpdateInfo = {
        currentVersion: this.currentVersion,
        latestVersion,
        updateAvailable,
        dismissed,
        releaseUrl,
        releaseNotes,
        checkedAt
      }
      this.lastResult = info
      return info
    } catch {
      this.lastResult = fallback
      return fallback
    } finally {
      clearTimeout(timer)
    }
  }
}
