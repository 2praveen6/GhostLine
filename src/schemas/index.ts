import { z } from 'zod'

export const ChannelTypeSchema = z.enum(['Phone', 'SMS', 'Email', 'Radio'])

export const PersonSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.enum(['coordinator', 'member']),
  available: z.boolean(),
  position: z.object({ x: z.number(), y: z.number() }),
})

export const ConnectionSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  channel: ChannelTypeSchema,
  isBackup: z.boolean(),
})

export const NetworkSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  people: z.array(PersonSchema).max(100),
  connections: z.array(ConnectionSchema).max(500),
})

export const FailureScenarioSchema = z.object({
  unavailablePersonIds: z.array(z.string()),
  failedChannels: z.array(ChannelTypeSchema),
  failedConnectionIds: z.array(z.string()),
})

export type ValidatedChannelType = z.infer<typeof ChannelTypeSchema>
export type ValidatedPerson = z.infer<typeof PersonSchema>
export type ValidatedConnection = z.infer<typeof ConnectionSchema>
export type ValidatedNetwork = z.infer<typeof NetworkSchema>
export type ValidatedFailureScenario = z.infer<typeof FailureScenarioSchema>

// ─── Projects and export files ───────────────────────────────────────────────

export const ProjectNameSchema = z.string().trim().min(1).max(100)
export const BackupBudgetSchema = z.number().int().min(0).max(500)

export const ProjectSchema = z.object({
  id: z.string().min(1),
  name: ProjectNameSchema,
  network: NetworkSchema,
  failures: FailureScenarioSchema,
  backupBudget: BackupBudgetSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export const EXPORT_FORMAT = 'ghostline-network' as const
export const EXPORT_VERSION = 1 as const

export const ExportFileSchema = z
  .object({
    format: z.literal(EXPORT_FORMAT),
    version: z.literal(EXPORT_VERSION),
    exportedAt: z.string().datetime(),
    project: z
      .object({
        name: ProjectNameSchema,
        network: NetworkSchema,
        failures: FailureScenarioSchema,
        backupBudget: BackupBudgetSchema,
      })
      .strict(),
  })
  .strict()
