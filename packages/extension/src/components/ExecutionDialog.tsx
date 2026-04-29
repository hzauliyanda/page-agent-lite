import { useState } from 'react'
import { AlertTriangle, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ExecutionMode } from '@/lib/scriptTypes'

interface ExecutionDialogProps {
  scriptName: string
  onSelectMode: (mode: ExecutionMode) => void
  onCancel: () => void
}

export function ExecutionDialog({ scriptName, onSelectMode, onCancel }: ExecutionDialogProps) {
  const [selectedMode, setSelectedMode] = useState<ExecutionMode>('new-tab')
  const [isCurrentTabConfirmed, setIsCurrentTabConfirmed] = useState(false)

  const handleExecute = () => {
    if (selectedMode === 'current-tab' && !isCurrentTabConfirmed) {
      setIsCurrentTabConfirmed(true)
      return
    }
    onSelectMode(selectedMode)
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-background rounded-lg shadow-lg max-w-md w-full p-6">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <Play className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">Run Script: {scriptName}</h2>
        </div>

        {/* Execution mode selection */}
        <div className="space-y-3 mb-6">
          <label className="text-sm font-medium">Execution Mode:</label>

          {/* New Tab Option */}
          <div
            className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${
              selectedMode === 'new-tab'
                ? 'border-primary bg-primary/5'
                : 'border-border hover:border-primary/50'
            }`}
            onClick={() => {
              setSelectedMode('new-tab')
              setIsCurrentTabConfirmed(false)
            }}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="execution-mode"
                checked={selectedMode === 'new-tab'}
                onChange={() => {
                  setSelectedMode('new-tab')
                  setIsCurrentTabConfirmed(false)
                }}
                className="mt-1"
              />
              <div className="flex-1">
                <div className="font-medium mb-1">New Tab (Recommended)</div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>• Creates a new tab and switches focus to it</div>
                  <div>• You can see execution details in real-time</div>
                  <div>• Original tab is preserved</div>
                  <div>• Best for: Background execution, batch tasks</div>
                </div>
              </div>
            </div>
          </div>

          {/* Current Tab Option */}
          <div
            className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${
              selectedMode === 'current-tab'
                ? 'border-primary bg-primary/5'
                : 'border-border hover:border-primary/50'
            }`}
            onClick={() => {
              setSelectedMode('current-tab')
              setIsCurrentTabConfirmed(false)
            }}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="execution-mode"
                checked={selectedMode === 'current-tab'}
                onChange={() => {
                  setSelectedMode('current-tab')
                  setIsCurrentTabConfirmed(false)
                }}
                className="mt-1"
              />
              <div className="flex-1">
                <div className="font-medium mb-1">Current Tab</div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>• Executes in the current tab (overwrites current page)</div>
                  <div>• Best for: Demonstration, debugging</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Warning for Current Tab mode */}
        {selectedMode === 'current-tab' && !isCurrentTabConfirmed && (
          <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg dark:bg-yellow-900/20 dark:border-yellow-800">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-600 dark:text-yellow-500 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-yellow-800 dark:text-yellow-200">
                <div className="font-medium mb-1">Warning: Current Tab Mode</div>
                <div>
                  This will overwrite your current page. Any unsaved work will be lost.
                  Are you sure you want to continue?
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            onClick={onCancel}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            variant="default"
            onClick={handleExecute}
            className="cursor-pointer"
          >
            <Play className="w-4 h-4 mr-2" />
            {selectedMode === 'current-tab' && isCurrentTabConfirmed ? 'Confirm & Start' : 'Start'}
          </Button>
        </div>
      </div>
    </div>
  )
}
