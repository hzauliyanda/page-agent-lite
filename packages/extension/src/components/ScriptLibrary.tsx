import { useState, useEffect } from 'react'
import { Bot, Copy, Clock, Download, Edit, FileText, Play, Trash2, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { RecordedScript } from '@/lib/scriptTypes'
import {
  listScripts,
  deleteScript,
  duplicateScript,
} from '@/lib/recordedScripts'

interface ScriptLibraryProps {
	onRunScript: (script: RecordedScript) => void
	onEditScript: (script: RecordedScript) => void
	onStartRecording?: () => void
	onSendToAI?: (taskDescription: string) => void
}

export function ScriptLibrary({ onRunScript, onEditScript, onStartRecording, onSendToAI }: ScriptLibraryProps) {
  const [scripts, setScripts] = useState<RecordedScript[]>([])
  const [sortBy, setSortBy] = useState<'created' | 'name' | 'executed'>('created')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadScripts()
  }, [sortBy])

  const loadScripts = async () => {
    setLoading(true)
    try {
      const loadedScripts = await listScripts(sortBy)
      setScripts(loadedScripts)
    } catch (error) {
      console.error('Failed to load scripts:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (scriptId: string, scriptName: string) => {
    if (!confirm(`Are you sure you want to delete "${scriptName}"?`)) {
      return
    }

    try {
      await deleteScript(scriptId)
      setScripts(scripts.filter((s) => s.id !== scriptId))
    } catch (error) {
      console.error('Failed to delete script:', error)
      alert('Failed to delete script. Please try again.')
    }
  }

  const handleDuplicate = async (scriptId: string, originalName: string) => {
    const newName = prompt(`Enter name for duplicate:`, `${originalName} (copy)`)
    if (!newName) return

    try {
      const duplicate = await duplicateScript(scriptId, newName)
      setScripts([duplicate, ...scripts])
    } catch (error) {
      console.error('Failed to duplicate script:', error)
      alert('Failed to duplicate script. Please try again.')
    }
  }

  const handleExport = (script: RecordedScript) => {
    try {
      // Create a TypeScript file with the script code
      const blob = new Blob([script.code], { type: 'text/typescript' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${script.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.ts`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Failed to export script:', error)
      alert('Failed to export script. Please try again.')
    }
  }

  const getSuccessRateColor = (rate: number) => {
    if (rate >= 0.9) return 'text-green-600'
    if (rate >= 0.7) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getSuccessRateIcon = (rate: number) => {
    if (rate >= 0.9) return '✅'
    if (rate >= 0.7) return '⚠️'
    return '❌'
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

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`
    const minutes = Math.floor(seconds / 60)
    return `${minutes}m ${seconds % 60}s`
  }


  const handleSendToAI = (script: RecordedScript) => {
    if (!onSendToAI) return

    // Simple conversion: just include the script URL and step count
    const taskDescription = `请帮我执行以下操作:
访问网页: ${script.startUrl}
执行 ${script.metadata.stepsCount} 个步骤

完整的Playwright脚本代码:
${script.code}`

    onSendToAI(taskDescription)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-sm text-muted-foreground">Loading scripts...</div>
      </div>
    )
  }

  if (scripts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <FileText className="w-12 h-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium mb-2">No Scripts Yet</h3>
        <p className="text-sm text-muted-foreground max-w-xs mb-4">
          Record your first script to get started. Scripts will appear here after recording.
        </p>
        {onStartRecording && (
          <Button onClick={onStartRecording} className="cursor-pointer">
            <Play className="w-4 h-4 mr-2" />
            Start Recording
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header with sort options */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Script Library</h2>
        <div className="flex items-center gap-2">
          {onStartRecording && (
            <Button size="sm" onClick={onStartRecording} className="cursor-pointer">
              <Play className="w-3 h-3 mr-1" />
              New Recording
            </Button>
          )}
          <span className="text-xs text-muted-foreground">Sort by:</span>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant={sortBy === 'created' ? 'default' : 'outline'}
              onClick={() => setSortBy('created')}
              className="text-xs"
            >
              Created
            </Button>
            <Button
              size="sm"
              variant={sortBy === 'name' ? 'default' : 'outline'}
              onClick={() => setSortBy('name')}
              className="text-xs"
            >
              Name
            </Button>
            <Button
              size="sm"
              variant={sortBy === 'executed' ? 'default' : 'outline'}
              onClick={() => setSortBy('executed')}
              className="text-xs"
            >
              Last Run
            </Button>
          </div>
        </div>
      </div>

      {/* Script list */}
      <div className="space-y-2">
        {scripts.map((script) => (
          <div
            key={script.id}
            className="border rounded-lg p-4 hover:bg-accent/50 transition-colors"
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1">
                <h3 className="font-medium mb-1 flex items-center gap-2">
                  {script.name}
                  {script.metadata.executionCount > 0 && (
                    <span className={`text-xs ${getSuccessRateColor(script.metadata.successRate)}`}>
                      {getSuccessRateIcon(script.metadata.successRate)} {Math.round(script.metadata.successRate * 100)}%
                    </span>
                  )}
                </h3>
                {script.description && (
                  <p className="text-xs text-muted-foreground mb-2">{script.description}</p>
                )}
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    <span>{script.metadata.stepsCount} steps</span>
                  </div>
                  {script.metadata.estimatedDuration > 0 && (
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{formatDuration(script.metadata.estimatedDuration)}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{formatTimeAgo(script.updatedAt)}</span>
                  </div>
                  {script.metadata.executionCount > 0 && (
                    <span>Run {script.metadata.executionCount}×</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-1 font-mono truncate">
                  goto: {script.startUrl}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1 ml-2">
                {onSendToAI && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => handleSendToAI(script)}
                    className="cursor-pointer"
                    title="Send to AI agent"
                  >
                    <Bot className="w-3 h-3" />
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onEditScript(script)}
                  className="cursor-pointer"
                  title="Edit script"
                >
                  <Edit className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExport(script)}
                  className="cursor-pointer"
                  title="Export as TypeScript"
                >
                  <Download className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDuplicate(script.id, script.name)}
                  className="cursor-pointer"
                  title="Duplicate script"
                >
                  <Copy className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDelete(script.id, script.name)}
                  className="cursor-pointer text-destructive hover:text-destructive"
                  title="Delete script"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
