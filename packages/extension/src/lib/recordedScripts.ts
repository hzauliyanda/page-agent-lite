import type { RecordedScript } from './scriptTypes'

import { getDB } from './db'

export async function saveScript(
  script: Omit<RecordedScript, 'id' | 'createdAt' | 'updatedAt'>
): Promise<RecordedScript> {
  const db = await getDB()
  const now = Date.now()

  const record: RecordedScript = {
    ...script,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  }

  await db.put('recordedScripts', record)
  return record
}

export async function listScripts(
  sortBy: 'created' | 'name' | 'executed' = 'created'
): Promise<RecordedScript[]> {
  const db = await getDB()

  let indexName: 'by-created' | 'by-name' | 'by-executed' = 'by-created'

  if (sortBy === 'name') {
    indexName = 'by-name'
  } else if (sortBy === 'executed') {
    indexName = 'by-executed'
  }

  const scripts = await db.getAllFromIndex('recordedScripts', indexName)

  // For 'created' and 'executed', reverse to get newest first
  if (sortBy !== 'name') {
    return scripts.reverse()
  }

  return scripts
}

export async function getScript(id: string): Promise<RecordedScript | undefined> {
  const db = await getDB()
  return db.get('recordedScripts', id)
}

export async function updateScript(
  id: string,
  updates: Partial<Omit<RecordedScript, 'id' | 'createdAt'>>,
  saveVersion = false
): Promise<void> {
  const db = await getDB()
  const existing = await db.get('recordedScripts', id)

  if (!existing) {
    throw new Error(`Script not found: ${id}`)
  }

  // Save current code as version if code changed
  if (saveVersion && updates.code && updates.code !== existing.code) {
    const newVersion = {
      id: crypto.randomUUID(),
      code: existing.code,
      description: existing.versions[existing.versions.length - 1]?.description,
      createdAt: existing.updatedAt,
      createdBy: 'auto' as const,
    }

    updates.versions = [...existing.versions, newVersion]
  } else if (!updates.versions) {
    updates.versions = existing.versions
  }

  const updated: RecordedScript = {
    ...existing,
    ...updates,
    id, // Ensure id doesn't change
    createdAt: existing.createdAt, // Ensure createdAt doesn't change
    updatedAt: Date.now(),
  }

  await db.put('recordedScripts', updated)
}

export async function deleteScript(id: string): Promise<void> {
  const db = await getDB()
  await db.delete('recordedScripts', id)
}

export async function duplicateScript(
  id: string,
  newName: string
): Promise<RecordedScript> {
  const existing = await getScript(id)

  if (!existing) {
    throw new Error(`Script not found: ${id}`)
  }

  const duplicate: Omit<RecordedScript, 'id' | 'createdAt' | 'updatedAt'> = {
    ...existing,
    name: newName,
    versions: [], // Start fresh with no versions
    metadata: {
      ...existing.metadata,
      executionCount: 0,
      successRate: 1, // Reset success rate
      lastExecutedAt: undefined,
    },
  }

  return saveScript(duplicate)
}

export async function addVersion(
  scriptId: string,
  code: string,
  description?: string
): Promise<void> {
  const db = await getDB()
  const existing = await db.get('recordedScripts', scriptId)

  if (!existing) {
    throw new Error(`Script not found: ${scriptId}`)
  }

  const newVersion = {
    id: crypto.randomUUID(),
    code,
    description,
    createdAt: Date.now(),
    createdBy: 'user' as const,
  }

  await db.put('recordedScripts', {
    ...existing,
    versions: [...existing.versions, newVersion],
    updatedAt: Date.now(),
  })
}

export async function restoreVersion(
  scriptId: string,
  versionId: string
): Promise<void> {
  const existing = await getScript(scriptId)

  if (!existing) {
    throw new Error(`Script not found: ${scriptId}`)
  }

  const version = existing.versions.find((v) => v.id === versionId)

  if (!version) {
    throw new Error(`Version not found: ${versionId}`)
  }

  await updateScript(scriptId, {
    code: version.code,
  })
}

export async function recordExecution(
  scriptId: string,
  result: 'success' | 'error',
  duration: number
): Promise<void> {
  const existing = await getScript(scriptId)

  if (!existing) {
    throw new Error(`Script not found: ${scriptId}`)
  }

  const newExecutionCount = existing.metadata.executionCount + 1
  const oldSuccessRate = existing.metadata.successRate
  const thisSuccess = result === 'success' ? 1 : 0

  // Calculate new success rate as weighted average
  const newSuccessRate =
    oldSuccessRate * (existing.metadata.executionCount / newExecutionCount) +
    thisSuccess * (1 / newExecutionCount)

  await updateScript(scriptId, {
    metadata: {
      ...existing.metadata,
      executionCount: newExecutionCount,
      successRate: newSuccessRate,
      lastExecutedAt: Date.now(),
      estimatedDuration: duration, // Update with actual duration
    },
  })
}
