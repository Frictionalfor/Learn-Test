export interface AppUpdateInfo {
  currentVersion: string
  latestVersion: string
  updateAvailable: boolean
  dismissed: boolean
  releaseUrl: string
  releaseNotes: string
  checkedAt: string
}
