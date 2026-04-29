import { useState, useEffect } from 'react'
import { Circle, Square, Undo, AlertCircle, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { RecordedOperation, RecordingState } from '@/lib/scriptTypes'

interface RecordPanelProps {
  onStartRecording: () => void
  onStopRecording: (state: RecordingState) => void
}

export function RecordPanel({ onStartRecording, onStopRecording }: RecordPanelProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [operations, setOperations] = useState<RecordedOperation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [currentUrl, setCurrentUrl] = useState<string>('')

  // Get current tab URL and sync recording state on mount
  useEffect(() => {
    const init = async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!tab.id) return

      if (tab.url) {
        setCurrentUrl(tab.url)
      }

      // Check if there's an active recording
      try {
        const response = await chrome.tabs.sendMessage(tab.id, {
          type: 'SCRIPT_RECORDER_CONTROL',
          payload: { type: 'GET_RECORDING_STATE' },
        })

        if (response.type === 'RECORDING_STATE' && response.state.isRecording) {
          setIsRecording(true)
          setOperations(response.state.operations)
          setCurrentUrl(response.state.startUrl)
          console.log('[RecordPanel] Synced with active recording')
        }
      } catch (error) {
        // Content script not loaded or no active recording, ignore
        console.log('[RecordPanel] No active recording found or content script not loaded')
      }
    }

    init()
  }, [])

  useEffect(() => {
    // Listen for recording updates from content script
    const handleMessage = (message: any) => {
      if (message.type === 'SCRIPT_RECORDER_UPDATE') {
        setOperations(message.payload.operations)
        setError(null) // Clear error on successful update
      }
    }

    chrome.runtime.onMessage.addListener(handleMessage)
    return () => chrome.runtime.onMessage.removeListener(handleMessage)
  }, [])

  const handleStart = async () => {
    setError(null)

    // Check if there's an active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab.id) {
      setError('No active tab found. Please open a webpage first.')
      return
    }

    // Check if tab is on a valid page
    if (!tab.url || tab.url.startsWith('chrome://')) {
      setError('Please navigate to a regular webpage first (not chrome:// pages).')
      return
    }

    try {
      // Try to ping content script first
      let contentScriptLoaded = false
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'PING' })
        contentScriptLoaded = true
      } catch (e) {
        // Content script not loaded, inject it
        console.log('[RecordPanel] Content script not loaded, reloading page...')
        setError('Loading content script... Please wait.')

        // Reload the page to load content script
        await chrome.tabs.reload(tab.id)

        // Wait for page to load
        await new Promise(resolve => setTimeout(resolve, 2000))

        // Try again
        try {
          await chrome.tabs.sendMessage(tab.id, { type: 'PING' })
          contentScriptLoaded = true
        } catch (e2) {
          setError('Content script still not loaded. Please refresh the page manually (F5).')
          return
        }
      }

      if (!contentScriptLoaded) {
        setError('Failed to load content script. Please refresh the page (F5) and try again.')
        return
      }

      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'SCRIPT_RECORDER_CONTROL',
        payload: { type: 'START_RECORDING' },
      })

      if (response.type === 'RECORDING_STATE') {
        setIsRecording(true)
        setOperations(response.state.operations)
        setCurrentUrl(tab.url)
      } else if (response.type === 'RECORDING_ERROR') {
        setError(`Failed to start recording: ${response.error}`)
        console.error('Failed to start recording:', response.error)
      }
    } catch (error: any) {
      if (error.message?.includes('Receiving end does not exist')) {
        setError('Content script not loaded. Please refresh the page (press F5) and try again.')
      } else {
        setError(`Failed to start recording: ${error.message || 'Unknown error'}`)
      }
      console.error('Failed to start recording:', error)
    }
  }

  const handleStop = async () => {
    setError(null)
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab.id) {
      setError('No active tab found')
      return
    }

    try {
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'SCRIPT_RECORDER_CONTROL',
        payload: { type: 'STOP_RECORDING' },
      })

      if (response.type === 'RECORDING_STATE') {
        setIsRecording(false)
        setOperations(response.state.operations)
        onStopRecording(response.state)
      } else if (response.type === 'RECORDING_ERROR') {
        // Recording state was out of sync, reset local state
        setIsRecording(false)
        setError(`Failed to stop recording: ${response.error}`)
        console.error('Failed to stop recording:', response.error)
      }
    } catch (error: any) {
      // Reset local state on communication error
      setIsRecording(false)
      if (error.message?.includes('Receiving end does not exist')) {
        setError('Content script not loaded. The page may have been reloaded. Please refresh and try again.')
      } else {
        setError(`Failed to stop recording: ${error.message || 'Unknown error'}`)
      }
      console.error('Failed to stop recording:', error)
    }
  }

  const handleUndo = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab.id) return

    try {
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'SCRIPT_RECORDER_CONTROL',
        payload: { type: 'UNDO_LAST_STEP' },
      })

      if (response.type === 'RECORDING_STATE') {
        setOperations(response.state.operations)
      } else if (response.type === 'RECORDING_ERROR') {
        // If undo fails, it might mean recording is no longer active
        setIsRecording(false)
        setError(`Failed to undo: ${response.error}`)
        console.error('Failed to undo:', response.error)
      }
    } catch (error: any) {
      setIsRecording(false)
      if (error.message?.includes('Receiving end does not exist')) {
        setError('Content script not loaded. The page may have been reloaded.')
      } else {
        setError(`Failed to undo: ${error.message || 'Unknown error'}`)
      }
      console.error('Failed to undo:', error)
    }
  }

  const getOperationIcon = (op: RecordedOperation) => {
    switch (op.type) {
      case 'click':
        return '👆'
      case 'fill':
        return '⌨️'
      case 'selectOption':
        return '📋'
      case 'goto':
        return '🔄'
      case 'waitForTimeout':
        return '⏳'
      default:
        return '•'
    }
  }

  const formatOperation = (op: RecordedOperation) => {
    const icon = getOperationIcon(op)

    switch (op.type) {
      case 'click':
        return `${icon} XPath:\n    ${op.xpath}\n    click()`
      case 'fill':
        const displayValue = op.value && op.value.length > 20 ? '*****' : op.value
        return `${icon} XPath:\n    ${op.xpath}\n    fill: '${displayValue}'`
      case 'selectOption':
        return `${icon} XPath:\n    ${op.xpath}\n    selectOption: '${op.value}'`
      case 'goto':
        return `${icon} navigate to ${op.value}`
      case 'waitForTimeout':
        return `${icon} wait ${op.value}s`
      default:
        return `${icon} ${op.type}`
    }
  }

  return (
    <div className="space-y-4">
      {/* Current URL indicator */}
      {currentUrl && !isRecording && (
        <div className="text-xs text-muted-foreground p-2 bg-muted/50 rounded">
          <div className="flex items-center gap-1 mb-1">
            <ExternalLink className="w-3 h-3" />
            <span>Current page:</span>
          </div>
          <div className="font-mono truncate">{currentUrl}</div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-red-700">{error}</div>
          </div>
        </div>
      )}

      {isRecording ? (
        <div className="flex items-center gap-2">
          <Circle className="w-3 h-3 text-red-500 animate-pulse" />
          <span className="text-sm font-medium text-red-600">
            Recording... ({operations.length} steps)
          </span>
          <Button size="sm" variant="outline" onClick={handleUndo} disabled={operations.length === 0}>
            <Undo className="w-4 h-4 mr-1" />
            Undo
          </Button>
          <Button size="sm" variant="destructive" onClick={handleStop}>
            <Square className="w-4 h-4 mr-1" />
            Stop
          </Button>
        </div>
      ) : (
        <Button onClick={handleStart} className="w-full">
          <Circle className="w-4 h-4 mr-2" />
          Start Recording
        </Button>
      )}

      {operations.length > 0 && (
        <div className="mt-4 border rounded-lg p-4">
          <h3 className="text-sm font-medium mb-2">Captured Steps ({operations.length}):</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {operations.map((op, index) => (
              <div
                key={op.id}
                className={`text-xs font-mono p-2 rounded ${op.unstable ? 'bg-yellow-50 border border-yellow-200' : 'bg-gray-50'}`}
              >
                <div className="text-gray-500 mb-1">{index + 1}.</div>
                <pre className="whitespace-pre-wrap">{formatOperation(op)}</pre>
                {op.unstable && (
                  <div className="text-yellow-600 mt-1">⚠️ Unstable selector (uses text content)</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
