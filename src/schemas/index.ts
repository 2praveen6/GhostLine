import { z } from 'zod'

export const ChannelTypeSchema = z.enum(['Phone', 'SMS', 'Email', 'Radio'])

export const PersonSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  failed: z.boolean().default(false),
  isSource: z.boolean().default(false),
  position: z.object({ x: z.number(), y: z.number() }).default({ x: 0, y: 0 }),
})

export const LinkSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  channel: ChannelTypeSchema,
  failed: z.boolean().default(false),
  isBackup: z.boolean().default(false),
})

export const TelephoneTreeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  persons: z.array(PersonSchema),
  links: z.array(LinkSchema),
  backupCandidateIds: z.array(z.string()).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export const FailureLogEntrySchema = z.object({
  entityId: z.string().min(1),
  entityType: z.enum(['person', 'link']),
  timestamp: z.string().datetime(),
})

export const ScenarioSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100),
  description: z.string().default(''),
  tree: TelephoneTreeSchema,
  savedAt: z.string().datetime(),
})

export type ValidatedChannelType = z.infer<typeof ChannelTypeSchema>
export type ValidatedPerson = z.infer<typeof PersonSchema>
export type ValidatedLink = z.infer<typeof LinkSchema>
export type ValidatedTelephoneTree = z.infer<typeof TelephoneTreeSchema>
export type ValidatedScenario = z.infer<typeof ScenarioSchema>
