import { useState, useEffect } from 'react'
import { Save, RotateCcw, Clock, Play, ArrowLeft, History as HistoryIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { RecordedScript } from '@/lib/scriptTypes'
import { getScript, updateScript, addVersion, restoreVersion } from '@/lib/recordedScripts'

interface ScriptEditorProps {
  scriptId: string
  onBack: () => void
  onRunScript: (script: RecordedScript) => void
}

export function ScriptEditor({ scriptId, onBack, onRunScript }: ScriptEditorProps) {
  const [script, setScript] = useState<RecordedScript | null>(null)
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [showVersionHistory, setShowVersionHistory] = useState(false)
  const [saving, setSaving] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)

  useEffect(() => {
    loadScript()
  }, [scriptId])

  const loadScript = async () => {
    try {
      const loadedScript = await getScript(scriptId)
      if (loadedScript) {
        setScript(loadedScript)
        setCode(loadedScript.code)
        setDescription(loadedScript.description || '')
      }
    } catch (error) {
      console.error('Failed to load script:', error)
      alert('Failed to load script. Please try again.')
    }
  }

  const handleSave = async () => {
    if (!script || saving) return

    setSaving(true)
    try {
      await updateScript(scriptId, {
        code,
        description,
      }, true) // Save current version before updating

      // Reload to get updated script
      await loadScript()
      setHasChanges(false)
      alert('Script saved successfully!')
    } catch (error) {
      console.error('Failed to save script:', error)
      alert('Failed to save script. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleRestoreVersion = async (versionId: string) => {
    if (!script) return
    if (!confirm('Restore this version? Current code will be saved as a new version.')) {
      return
    }

    try {
      await restoreVersion(scriptId, versionId)
      await loadScript()
      setHasChanges(false)
      alert('Version restored successfully!')
    } catch (error) {
      console.error('Failed to restore version:', error)
      alert('Failed to restore version. Please try again.')
    }
  }

  const handleSaveAsVersion = async () => {
    if (!script) return

    const versionDescription = prompt('Enter a description for this version:', 'Manual save')
    if (!versionDescription) return

    try {
      await addVersion(scriptId, code, versionDescription)
      await loadScript()
      setHasChanges(false)
      alert('Version saved successfully!')
    } catch (error) {
      console.error('Failed to save version:', error)
      alert('Failed to save version. Please try again.')
    }
  }

  const handleRun = () => {
    if (hasChanges) {
      if (!confirm('You have unsaved changes. Run with current code or save first?')) {
        return
      }
    }

    if (script) {
      onRunScript(script)
    }
  }

  const handleCodeChange = (newCode: string) => {
    setCode(newCode)
    setHasChanges(newCode !== script?.code)
  }

  const formatTimeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000)
    if (seconds < 60) return 'just now'
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    return `${days}d ago`
  }

  if (!script) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-sm text-muted-foreground">Loading script...</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={onBack}
            className="cursor-pointer"
            title="Back to library"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              {script.name}
              {hasChanges && (
                <span className="text-xs text-yellow-600 font-normal">(unsaved)</span>
              )}
            </h2>
            <p className="text-xs text-muted-foreground">
              {script.startUrl}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowVersionHistory(!showVersionHistory)}
            className="cursor-pointer"
            title="View version history"
          >
            <HistoryIcon className="w-4 h-4 mr-1" />
            History ({script.versions.length + 1})
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleSaveAsVersion}
            className="cursor-pointer"
            title="Save as new version"
            disabled={!hasChanges}
          >
            <Clock className="w-4 h-4 mr-1" />
            Save Version
          </Button>
          <Button
            size="sm"
            variant="default"
            onClick={handleRun}
            className="cursor-pointer"
            title="Run script"
          >
            <Play className="w-4 h-4 mr-1" />
            Run
          </Button>
          <Button
            size="sm"
            variant="default"
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className="cursor-pointer"
            title="Save changes"
          >
            <Save className="w-4 h-4 mr-1" />
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </div>

      {/* Version History Panel */}
      {showVersionHistory && (
        <div className="border-b px-4 py-3 bg-muted/30">
          <h3 className="text-sm font-medium mb-2">Version History</h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {/* Current version */}
            <div
              className="flex items-center justify-between p-2 rounded bg-background border"
            >
              <div className="flex-1">
                <div className="text-sm font-medium">Current (editing)</div>
                <div className="text-xs text-muted-foreground">
                  {formatTimeAgo(script.updatedAt)} • {script.versions.length > 0 ? 'Modified' : 'Initial recording'}
                </div>
              </div>
              <span className="text-xs text-muted-foreground">Latest</span>
            </div>

            {/* Historical versions */}
            {script.versions.slice().reverse().map((version, index) => (
              <div
                key={version.id}
                className="flex items-center justify-between p-2 rounded bg-background border hover:bg-accent/50 transition-colors"
              >
                <div className="flex-1">
                  <div className="text-sm font-medium">
                    v{script.versions.length - index}
                    {version.description && `: ${version.description}`}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatTimeAgo(version.createdAt)} • {version.createdBy === 'user' ? 'Manual save' : 'Auto-saved'}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleRestoreVersion(version.id)}
                  className="cursor-pointer"
                  title="Restore this version"
                >
                  <RotateCcw className="w-3 h-3 mr-1" />
                  Restore
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Description field */}
      <div className="border-b px-4 py-3">
        <label className="text-sm font-medium mb-1 block">Description</label>
        <input
          type="text"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value)
            setHasChanges(e.target.value !== script.description)
          }}
          placeholder="Add a description for this script..."
          className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {/* Code editor */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="px-4 py-2 border-b bg-muted/30">
          <span className="text-xs text-muted-foreground">Script Code (TypeScript)</span>
        </div>
        <div className="flex-1 overflow-auto">
          <textarea
            value={code}
            onChange={(e) => handleCodeChange(e.target.value)}
            className="w-full h-full p-4 font-mono text-xs resize-none focus:outline-none"
            spellCheck={false}
            placeholder="// Script code will appear here..."
          />
        </div>
      </div>

      {/* Footer with metadata */}
      <div className="border-t px-4 py-2 bg-muted/30">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-4">
            <span>{script.metadata.stepsCount} steps</span>
            <span>Created {formatTimeAgo(script.createdAt)}</span>
            {script.metadata.executionCount > 0 && (
              <span>Run {script.metadata.executionCount}×</span>
            )}
          </div>
          <div>
            {script.metadata.successRate > 0 && (
              <span className={script.metadata.successRate >= 0.9 ? 'text-green-600' : 'text-yellow-600'}>
                {Math.round(script.metadata.successRate * 100)}% success rate
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
