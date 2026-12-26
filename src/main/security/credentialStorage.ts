import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

const FALLBACK_KEY_BYTES = 32
const FALLBACK_KEY_HEX_LENGTH = FALLBACK_KEY_BYTES * 2

export class CredentialStorage {
  private fallbackKeyFile: string
  private warnedFallback = false

  constructor(private userDataPath: string) {
    this.fallbackKeyFile = path.join(userDataPath, '.keyset')
  }

  private ensureParentDir(): void {
    if (!fs.existsSync(this.userDataPath)) {
      fs.mkdirSync(this.userDataPath, { recursive: true })
    }
  }

  private readExistingFallbackKey(): Buffer {
    if (!fs.existsSync(this.fallbackKeyFile)) {
      throw new Error(
        'Local credential fallback key (.keyset) is missing. Existing credentials cannot be decrypted and must be re-entered.'
      )
    }
    const hex = fs.readFileSync(this.fallbackKeyFile, 'utf8').trim()
    if (hex.length !== FALLBACK_KEY_HEX_LENGTH || !/^[0-9a-fA-F]+$/.test(hex)) {
      throw new Error(
        'Local credential fallback key (.keyset) is corrupted. Please remove stale credentials and re-enter your API key.'
      )
    }
    return Buffer.from(hex, 'hex')
  }

  private getOrCreateFallbackKey(): Buffer {
    if (fs.existsSync(this.fallbackKeyFile)) {
      return this.readExistingFallbackKey()
    }
    this.ensureParentDir()
    const key = crypto.randomBytes(FALLBACK_KEY_BYTES)
    const tmpFile = `${this.fallbackKeyFile}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`
    fs.writeFileSync(tmpFile, key.toString('hex'), { mode: 0o600 })
    fs.renameSync(tmpFile, this.fallbackKeyFile)
    try {
      fs.chmodSync(this.fallbackKeyFile, 0o600)
    } catch {
      // Best-effort on platforms where POSIX chmod is not applicable (e.g. Windows)
    }
    return key
  }

  private getSafeStorage(): typeof import('electron').safeStorage | null {
    // Only attempt to load electron when running inside the Electron runtime
    if (!process.versions.electron) {
      return null
    }
    try {
      const electron = require('electron')
      return electron.safeStorage || null
    } catch {
      return null
    }
  }

  isSafeStorageAvailable(): boolean {
    const ss = this.getSafeStorage()
    return Boolean(
      ss &&
        typeof ss.isEncryptionAvailable === 'function' &&
        ss.isEncryptionAvailable()
    )
  }

  /**
   * Encrypts a secret string using the OS credential mechanism if available,
   * falling back to local AES-256-GCM.
   */
  encrypt(plaintext: string): string {
    if (!plaintext) {
      throw new Error('Cannot encrypt an empty credential')
    }

    if (this.isSafeStorageAvailable()) {
      const ss = this.getSafeStorage()!
      const encrypted = ss.encryptString(plaintext)
      return `safe:${encrypted.toString('base64')}`
    }

    if (!this.warnedFallback) {
      this.warnedFallback = true
      console.warn(
        '[CredentialStorage] OS secure storage unavailable; using local AES-256-GCM fallback key (.keyset with 0600 permissions).'
      )
    }

    // Fallback AES-256-GCM
    const iv = crypto.randomBytes(12)
    const key = this.getOrCreateFallbackKey()
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
    let encrypted = cipher.update(plaintext, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    const tag = cipher.getAuthTag()
    return `fallback:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`
  }

  /**
   * Decrypts an encrypted credential reference back into plaintext.
   * Rejects unknown or unprefixed formats instead of returning plaintext.
   */
  decrypt(storedReference: string): string {
    if (!storedReference || typeof storedReference !== 'string') {
      throw new Error('Credential reference is empty or invalid')
    }

    if (storedReference.startsWith('safe:')) {
      if (!this.isSafeStorageAvailable()) {
        throw new Error(
          'OS secure storage is unavailable; cannot decrypt stored credential.'
        )
      }
      const ss = this.getSafeStorage()!
      const encoded = storedReference.slice(5)
      if (!encoded) {
        throw new Error('Malformed safe-storage credential token')
      }
      const buffer = Buffer.from(encoded, 'base64')
      const decrypted = ss.decryptString(buffer)
      if (!decrypted) {
        throw new Error('Decrypted credential is empty')
      }
      return decrypted
    }

    if (storedReference.startsWith('fallback:')) {
      const parts = storedReference.split(':')
      if (parts.length !== 4) {
        throw new Error('Malformed fallback credential token')
      }
      const [, ivHex, tagHex, encryptedHex] = parts
      if (
        !/^[0-9a-fA-F]{24}$/.test(ivHex) ||
        !/^[0-9a-fA-F]{32}$/.test(tagHex) ||
        !encryptedHex ||
        !/^[0-9a-fA-F]+$/.test(encryptedHex)
      ) {
        throw new Error('Malformed fallback credential payload')
      }
      const iv = Buffer.from(ivHex, 'hex')
      const tag = Buffer.from(tagHex, 'hex')
      const key = this.readExistingFallbackKey()
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
      decipher.setAuthTag(tag)
      let decrypted = decipher.update(encryptedHex, 'hex', 'utf8')
      decrypted += decipher.final('utf8')
      if (!decrypted) {
        throw new Error('Decrypted credential is empty')
      }
      return decrypted
    }

    throw new Error('Unsupported credential reference format')
  }

  /**
   * Verifies that a stored credential reference can be decrypted without
   * exposing the secret value.
   */
  canDecrypt(storedReference: string): boolean {
    try {
      const value = this.decrypt(storedReference)
      return value.length > 0
    } catch {
      return false
    }
  }

  /**
   * Creates a masked display version of the key (e.g. sk-...1234).
   * Safe to send to renderer and logs.
   */
  mask(plaintext: string): string {
    if (!plaintext || plaintext.length < 8) {
      return '••••••••'
    }
    const prefix = plaintext.slice(0, 3)
    const suffix = plaintext.slice(-4)
    return `${prefix}••••••••${suffix}`
  }
}
