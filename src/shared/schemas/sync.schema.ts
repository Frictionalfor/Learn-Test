import { z } from 'zod'

export const noteExportFormatSchema = z.enum(['pdf', 'txt', 'docx'])

export const syncModeSchema = z.enum(['auto', 'ask'])

export const syncPairWithPeerSchema = z.object({
  pairingUri: z.string().min(10).max(2048),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  workspaceId: z.string().min(1)
})

export const syncNowSchema = z.object({
  peerId: z.string().min(1),
  workspaceId: z.string().min(1)
})

export const syncApproveSchema = z.object({
  requestId: z.string().min(1),
  workspaceId: z.string().min(1)
})
