import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

export class CredentialStorage {
  private fallbackKeyFile: string

  constructor(userDataPath: string) {
    this.fallbackKeyFile = path.join(userDataPath, '.keyset')
  }

  private getFallbackKey(): Buffer {
    if (!fs.existsSync(this.fallbackKeyFile)) {
      const key = crypto.randomBytes(32)
      fs.writeFileSync(this.fallbackKeyFile, key.toString('hex'), { mode: 0o600 })
      return key
    }
    const hex = fs.readFileSync(this.fallbackKeyFile, 'utf8').trim()
    return Buffer.from(hex, 'hex')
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

  /**
   * Encrypts a secret string using the OS credential mechanism if available,
   * falling back to local AES-256-GCM.
   */
  encrypt(plaintext: string): string {
    const ss = this.getSafeStorage()
    if (ss && typeof ss.isEncryptionAvailable === 'function' && ss.isEncryptionAvailable()) {
      const encrypted = ss.encryptString(plaintext)
      return `safe:${encrypted.toString('base64')}`
    }

    // Fallback AES-256-GCM
    const iv = crypto.randomBytes(12)
    const key = this.getFallbackKey()
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
    let encrypted = cipher.update(plaintext, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    const tag = cipher.getAuthTag()
    return `fallback:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`
  }

  /**
   * Decrypts an encrypted credential reference back into plaintext.
   */
  decrypt(storedReference: string): string {
    if (storedReference.startsWith('safe:')) {
      const ss = this.getSafeStorage()
      if (ss) {
        const buffer = Buffer.from(storedReference.slice(5), 'base64')
        return ss.decryptString(buffer)
      }
    }

    if (storedReference.startsWith('fallback:')) {
      const parts = storedReference.split(':')
      if (parts.length !== 4) {
        throw new Error('Malformed credential token')
      }
      const [, ivHex, tagHex, encryptedHex] = parts
      const iv = Buffer.from(ivHex, 'hex')
      const tag = Buffer.from(tagHex, 'hex')
      const key = this.getFallbackKey()
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
      decipher.setAuthTag(tag)
      let decrypted = decipher.update(encryptedHex, 'hex', 'utf8')
      decrypted += decipher.final('utf8')
      return decrypted
    }

    return storedReference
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
