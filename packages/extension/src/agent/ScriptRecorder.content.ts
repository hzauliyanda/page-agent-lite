import { generateSmartXPath } from '../lib/xpathGenerator'
import type { RecordedOperation, RecordingState } from '../lib/scriptTypes'

const DEBUG_PREFIX = '[ScriptRecorder]'

type RecordingMessage =
  | { type: 'START_RECORDING' }
  | { type: 'STOP_RECORDING' }
  | { type: 'GET_RECORDING_STATE' }
  | { type: 'UNDO_LAST_STEP' }

type RecordingResponse =
  | { type: 'RECORDING_STATE'; state: RecordingState }
  | { type: 'RECORDING_ERROR'; error: string }

class ScriptRecorder {
  private state: RecordingState = {
    isRecording: false,
    startUrl: '',
    operations: [],
    startTime: null,
  }

  private eventListeners: Array<() => void> = []

  constructor() {
    this.setupMessageListener()
    this.setupExtensionUnloadListener()
  }

  private setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type !== 'SCRIPT_RECORDER_CONTROL') return

      this.handleMessage(message.payload).then(sendResponse)
      return true // async response
    })
  }

  private setupExtensionUnloadListener() {
    // Clean up when extension is reloaded or unloaded
    chrome.runtime.onSuspend.addListener(() => {
      if (this.state.isRecording) {
        console.warn(`${DEBUG_PREFIX} Extension suspended, stopping recording`)
        this.state.isRecording = false
        this.detachEventListeners()
      }
    })
  }

  private async handleMessage(payload: RecordingMessage): Promise<RecordingResponse> {
    // Check if extension context is still valid
    if (!chrome.runtime?.id) {
      return {
        type: 'RECORDING_ERROR',
        error: 'Extension context invalidated',
      }
    }

    try {
      switch (payload.type) {
        case 'START_RECORDING':
          return this.startRecording()

        case 'STOP_RECORDING':
          return this.stopRecording()

        case 'GET_RECORDING_STATE':
          return {
            type: 'RECORDING_STATE',
            state: this.state,
          }

        case 'UNDO_LAST_STEP':
          return this.undoLastStep()

        default:
          return {
            type: 'RECORDING_ERROR',
            error: `Unknown message type`,
          }
      }
    } catch (error) {
      return {
        type: 'RECORDING_ERROR',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  private async startRecording(): Promise<RecordingResponse> {
    if (this.state.isRecording) {
      return {
        type: 'RECORDING_ERROR',
        error: 'Already recording',
      }
    }

    this.state = {
      isRecording: true,
      startUrl: window.location.href,
      operations: [],
      startTime: Date.now(),
    }

    this.attachEventListeners()
    console.log(`${DEBUG_PREFIX} Started recording on ${this.state.startUrl}`)

    return {
      type: 'RECORDING_STATE',
      state: this.state,
    }
  }

  private async stopRecording(): Promise<RecordingResponse> {
    if (!this.state.isRecording) {
      return {
        type: 'RECORDING_ERROR',
        error: 'Not recording',
      }
    }

    this.detachEventListeners()

    const finalState = { ...this.state }
    this.state.isRecording = false

    console.log(`${DEBUG_PREFIX} Stopped recording. Captured ${finalState.operations.length} steps`)

    return {
      type: 'RECORDING_STATE',
      state: finalState,
    }
  }

  private async undoLastStep(): Promise<RecordingResponse> {
    if (!this.state.isRecording) {
      return {
        type: 'RECORDING_ERROR',
        error: 'Not recording',
      }
    }

    if (this.state.operations.length === 0) {
      return {
        type: 'RECORDING_ERROR',
        error: 'No steps to undo',
      }
    }

    const removed = this.state.operations.pop()!

    console.log(`${DEBUG_PREFIX} Undone step: ${removed.type}`)

    return {
      type: 'RECORDING_STATE',
      state: this.state,
    }
  }

  private attachEventListeners() {
    // Click events
    const clickHandler = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (!target) return

      const xpathResult = generateSmartXPath(target)
      const operation: RecordedOperation = {
        id: crypto.randomUUID(),
        type: 'click',
        xpath: xpathResult.xpath,
        unstable: xpathResult.unstable,
        timestamp: Date.now(),
      }

      this.state.operations.push(operation)
      this.notifyUpdate()
    }

    document.addEventListener('click', clickHandler, true)
    this.eventListeners.push(() => document.removeEventListener('click', clickHandler, true))

    // Input events
    const inputHandler = (event: Event) => {
      const target = event.target as HTMLInputElement | HTMLTextAreaElement
      if (!target) return

      const xpathResult = generateSmartXPath(target)
      const value = target.value

      const operation: RecordedOperation = {
        id: crypto.randomUUID(),
        type: 'fill',
        xpath: xpathResult.xpath,
        value,
        unstable: xpathResult.unstable,
        timestamp: Date.now(),
      }

      this.state.operations.push(operation)
      this.notifyUpdate()
    }

    document.addEventListener('input', inputHandler, true)
    this.eventListeners.push(() => document.removeEventListener('input', inputHandler, true))

    // Change events (dropdowns, checkboxes)
    const changeHandler = (event: Event) => {
      const target = event.target as HTMLInputElement | HTMLSelectElement
      if (!target) return

      const xpathResult = generateSmartXPath(target)

      let operation: RecordedOperation

      if (target.tagName === 'SELECT') {
        const select = target as HTMLSelectElement
        const selectedOption = select.options[select.selectedIndex]
        operation = {
          id: crypto.randomUUID(),
          type: 'selectOption',
          xpath: xpathResult.xpath,
          value: selectedOption?.text || '',
          unstable: xpathResult.unstable,
          timestamp: Date.now(),
        }
      } else if (target.type === 'checkbox' || target.type === 'radio') {
        operation = {
          id: crypto.randomUUID(),
          type: 'fill',
          xpath: xpathResult.xpath,
          value: target.checked ? 'true' : 'false',
          unstable: xpathResult.unstable,
          timestamp: Date.now(),
        }
      } else {
        return // Skip other change events
      }

      this.state.operations.push(operation)
      this.notifyUpdate()
    }

    document.addEventListener('change', changeHandler, true)
    this.eventListeners.push(() => document.removeEventListener('change', changeHandler, true))

    // Navigation events (detected via popstate and beforeunload)
    const navigationHandler = () => {
      if (window.location.href !== this.state.startUrl) {
        const operation: RecordedOperation = {
          id: crypto.randomUUID(),
          type: 'goto',
          xpath: '',
          value: window.location.href,
          timestamp: Date.now(),
        }

        this.state.operations.push(operation)
        this.notifyUpdate()
      }
    }

    window.addEventListener('popstate', navigationHandler)
    this.eventListeners.push(() => window.removeEventListener('popstate', navigationHandler))
  }

  private detachEventListeners() {
    this.eventListeners.forEach((cleanup) => cleanup())
    this.eventListeners = []
  }

  private notifyUpdate() {
    // Send update to side panel
    // Check if extension context is still valid
    if (chrome.runtime?.id) {
      chrome.runtime.sendMessage({
        type: 'SCRIPT_RECORDER_UPDATE',
        payload: {
          operations: this.state.operations,
        },
      }).catch((error) => {
        // Ignore errors when extension context is invalidated (extension reload)
        // This is normal during development
        if (error.message.includes('Extension context invalidated')) {
          // Extension was reloaded, stop recording
          this.state.isRecording = false
          this.detachEventListeners()
        }
      })
    }
  }
}

// Initialize singleton
let recorder: ScriptRecorder | null = null

export function initScriptRecorder() {
  if (!recorder) {
    recorder = new ScriptRecorder()
    console.log(`${DEBUG_PREFIX} Initialized`)
  }
  return recorder
}
