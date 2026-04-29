import type { HistoricalEvent } from '@page-agent/core'

export type ScriptLanguage = 'typescript'

export type ExecutionMode = 'new-tab' | 'current-tab'

export type OperationType =
  | 'goto'
  | 'click'
  | 'fill'
  | 'selectOption'
  | 'scroll'
  | 'waitForTimeout'
  | 'evaluate'
  | 'setInputFiles'

export interface RecordedOperation {
  id: string
  type: OperationType
  xpath: string
  value?: string
  options?: Record<string, unknown>
  timestamp: number
  unstable?: boolean // true if XPath uses text content (less reliable)
}

export interface ScriptVersion {
  id: string
  code: string
  description?: string
  createdAt: number
  createdBy: 'user' | 'auto'
}

export interface ScriptMetadata {
  stepsCount: number
  estimatedDuration: number // seconds
  tags?: string[]
  lastExecutedAt?: number
  executionCount: number
  successRate: number // 0-1
}

export interface RecordedScript {
  id: string
  name: string
  description?: string
  startUrl: string
  code: string
  language: ScriptLanguage
  createdAt: number
  updatedAt: number
  versions: ScriptVersion[]
  metadata: ScriptMetadata
}

export interface ExecutionResult {
  success: boolean
  successRate: number
  duration: number
  results: StepResult[]
}

export interface StepResult {
  step: RecordedOperation
  status: 'success' | 'error'
  result?: unknown
  error?: Error
}

export interface RecordingState {
  isRecording: boolean
  startUrl: string
  operations: RecordedOperation[]
  startTime: number | null
}
