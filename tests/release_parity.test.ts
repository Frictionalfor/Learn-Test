import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '..')
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8')

describe('release v26.0.1 parity', () => {
  it('keeps package.json and android build.gradle.kts versions aligned', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string }
    const gradle = read('android/app/build.gradle.kts')
    expect(pkg.version).toBe('26.0.1')
    expect(gradle).toContain(`versionName = "${pkg.version}"`)
    expect(gradle).toContain('versionCode = 26001')
  })

  it('displays the matching version in the desktop sidebar', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string }
    const sidebar = read('src/renderer/src/layout/Sidebar.tsx')
    expect(sidebar).toContain(`>v${pkg.version}<`)
  })

  it('configures deterministic artifact filenames in electron-builder.yml', () => {
    const yml = read('electron-builder.yml')
    expect(yml).toContain('LearnAndTest-${version}-x64.AppImage')
    expect(yml).toContain('LearnAndTest-${version}-amd64.deb')
    expect(yml).toContain('LearnAndTest-Setup-${version}-x64.exe')
    expect(yml).toContain('LearnAndTest-${version}-${arch}.dmg')
  })

  it('links all platform installers and APK from website/index.html', () => {
    const html = read('website/index.html')
    const base = 'https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1'
    for (const file of [
      'LearnAndTest-26.0.1-x64.AppImage',
      'LearnAndTest-26.0.1-amd64.deb',
      'LearnAndTest-Setup-26.0.1-x64.exe',
      'LearnAndTest-26.0.1-arm64.dmg',
      'LearnAndTest-26.0.1-x64.dmg',
      'LearnAndTest-26.0.1-android.apk',
      'SHA256SUMS.txt'
    ]) {
      expect(html).toContain(`${base}/${file}`)
    }
  })

  it('keeps website/docs.html download matrix synced with v26.0.1', () => {
    const docs = read('website/docs.html')
    expect(docs).toContain('Release v26.0.1 Downloads')
    expect(docs).toContain('SHA256SUMS.txt')
    expect(docs).toContain('LearnAndTest-26.0.1-android.apk')
  })

  it('keeps README.md aligned with v26.0.1 downloads and Krow attribution', () => {
    const readme = read('README.md')
    expect(readme).toContain('## Download v26.0.1')
    expect(readme).toContain('Learn&amp;Test is a product of Krow.')
    expect(readme).toContain('Created by Swanand Gajkeshwar.')
    expect(readme).toContain('CHANGELOG.md')
  })

  it('ensures release.yml builds Android APK and generates SHA256SUMS.txt', () => {
    const workflow = read('.github/workflows/release.yml')
    expect(workflow).toContain('build-android:')
    expect(workflow).toContain('SHA256SUMS.txt')
    expect(workflow).toContain('dist-release/*')
  })
})
