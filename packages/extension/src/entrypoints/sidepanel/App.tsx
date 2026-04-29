import { History, Send, Settings, Square, FileText } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { ConfigPanel } from '@/components/ConfigPanel'
import { HistoryDetail } from '@/components/HistoryDetail'
import { HistoryList } from '@/components/HistoryList'
import { ActivityCard, EventCard } from '@/components/cards'
import { EmptyState, Logo, MotionOverlay, StatusDot } from '@/components/misc'
import { Button } from '@/components/ui/button'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupTextarea,
} from '@/components/ui/input-group'
import { saveSession } from '@/lib/db'

import { ScriptLibrary } from '@/components/ScriptLibrary'
import { ScriptEditor } from '@/components/ScriptEditor'
import { ExecutionDialog } from '@/components/ExecutionDialog'
import { RecordPanel } from '@/components/RecordPanel'
import type { RecordedScript, RecordingState } from '@/lib/scriptTypes'
import { saveScript, recordExecution } from '@/lib/recordedScripts'
import { generatePlaywrightCode } from '@/lib/codeGenerator'

import { useAgent } from '../../agent/useAgent'

type View =
	| { name: 'chat' }
	| { name: 'config' }
	| { name: 'history' }
	| { name: 'history-detail'; sessionId: string }
	| { name: 'scripts' }
	| { name: 'script-editor'; scriptId: string }
	| { name: 'recording' }

export default function App() {
	const [view, setView] = useState<View>({ name: 'chat' })
	const [inputValue, setInputValue] = useState('')
	const historyRef = useRef<HTMLDivElement>(null)
	const textareaRef = useRef<HTMLTextAreaElement>(null)
	const [scriptToExecute, setScriptToExecute] = useState<RecordedScript | null>(null)

	const { status, history, activity, currentTask, config, execute, stop, configure, getAgent } = useAgent()

	// Persist session when task finishes
	const prevStatusRef = useRef(status)
	useEffect(() => {
		const prev = prevStatusRef.current
		prevStatusRef.current = status

		if (
			prev === 'running' &&
			(status === 'completed' || status === 'error') &&
			history.length > 0 &&
			currentTask
		) {
			saveSession({ task: currentTask, history, status }).catch((err) =>
				console.error('[SidePanel] Failed to save session:', err)
			)
		}
	}, [status, history, currentTask])

	// Auto-scroll to bottom on new events
	useEffect(() => {
		if (historyRef.current) {
			historyRef.current.scrollTop = historyRef.current.scrollHeight
		}
	}, [history, activity])

	const runTask = useCallback(
		(task: string) => {
			const normalizedTask = task.trim()
			if (!normalizedTask || status === 'running') return

			setInputValue('')
			setView({ name: 'chat' })

			execute(normalizedTask).catch((error) => {
				console.error('[SidePanel] Failed to execute task:', error)
			})
		},
		[execute, status]
	)

	const handleSubmit = useCallback(
		(e?: React.SyntheticEvent) => {
			e?.preventDefault()
			runTask(inputValue)
		},
		[inputValue, runTask]
	)

	const handleStop = useCallback(() => {
		console.log('[SidePanel] Stopping task...')
		stop()
	}, [stop])

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
			e.preventDefault()
			handleSubmit()
		}
	}

	// Script handlers
	const handleRunScript = useCallback((script: RecordedScript) => {
		setScriptToExecute(script)
	}, [])

	const handleSelectExecutionMode = useCallback(async (mode: 'new-tab' | 'current-tab') => {
		if (!scriptToExecute) return

		try {
			console.log('[SidePanel] Starting script execution via background:', scriptToExecute.name, 'mode:', mode)

			// Send execution request to background script
			const response = await chrome.runtime.sendMessage({
				type: 'SCRIPT_EXECUTION_REQUEST',
				payload: {
					script: scriptToExecute.code,
					mode: mode,
					sessionId: crypto.randomUUID(),
				},
			})

			console.log('[SidePanel] Received execution response:', response)

			if (response.type === 'SCRIPT_EXECUTION_RESULT') {
				const result = response.payload

				if (result.success) {
					alert(`✅ 脚本执行成功！\n\n执行了 ${result.results.length} 个步骤\n成功率: ${(result.successRate * 100).toFixed(0)}%\n耗时: ${result.duration.toFixed(1)}秒`)

					// Record execution
					await recordExecution(scriptToExecute.id, {
						success: result.success,
						successRate: result.successRate,
						duration: result.duration,
						timestamp: Date.now(),
					})
				} else {
					// Find the first failed step
					const failedStep = result.results.find(r => r.status === 'error')
					const errorDetails = failedStep?.error?.message || '未知错误'

					alert(`❌ 脚本执行失败！\n\n失败步骤: ${failedStep?.step.type}\n错误: ${errorDetails}\n\n成功: ${result.results.filter(r => r.status === 'success').length}/${result.results.length}`)

					// Record failed execution
					await recordExecution(scriptToExecute.id, {
						success: result.success,
						successRate: result.successRate,
						duration: result.duration,
						timestamp: Date.now(),
					})
				}
			}
		} catch (error) {
			console.error('[SidePanel] Script execution error:', error)
			alert(`❌ 脚本执行出错：${(error as Error).message}`)
		} finally {
			setScriptToExecute(null)
		}
	}, [scriptToExecute])

	const handleCancelExecution = useCallback(() => {
		setScriptToExecute(null)
	}, [])

	const handleEditScript = useCallback((script: RecordedScript) => {
		setView({ name: 'script-editor', scriptId: script.id })
	}, [])

	const handleStartRecording = useCallback(() => {
		setView({ name: 'recording' })
	}, [])

	const handleSendToAI = useCallback((taskDescription: string) => {
		// Switch to chat view and populate input
		setView({ name: 'chat' })
		setInputValue(taskDescription)
		// Focus on textarea
		setTimeout(() => {
			textareaRef.current?.focus()
		}, 100)
	}, [])

	const handleStopRecording = useCallback(async (state: RecordingState) => {
		// Generate script name
		const defaultName = `Recording ${new Date().toLocaleString()}`
		const scriptName = prompt('Enter a name for this script:', defaultName)
		if (!scriptName) return

		try {
			// Generate Playwright code from operations using codeGenerator
			const code = generatePlaywrightCode(state)

			// Save script
			await saveScript({
				name: scriptName,
				startUrl: state.startUrl,
				code,
				language: 'typescript',
				versions: [],
				metadata: {
					stepsCount: state.operations.length,
					estimatedDuration: 0,
					executionCount: 0,
					successRate: 1,
				},
			})

			// Navigate to script library
			setView({ name: 'scripts' })
		} catch (error) {
			console.error('Failed to save script:', error)
			alert('Failed to save script. Please try again.')
		}
	}, [])


	// --- View routing ---

	if (view.name === 'config') {
		return (
			<ConfigPanel
				config={config}
				onSave={async (newConfig) => {
					await configure(newConfig)
					setView({ name: 'chat' })
				}}
				onClose={() => setView({ name: 'chat' })}
			/>
		)
	}

	if (view.name === 'history') {
		return (
			<HistoryList
				onSelect={(id) => setView({ name: 'history-detail', sessionId: id })}
				onBack={() => setView({ name: 'chat' })}
				onRerun={runTask}
			/>
		)
	}

	if (view.name === 'history-detail') {
		return (
			<HistoryDetail
				sessionId={view.sessionId}
				onBack={() => setView({ name: 'history' })}
				onRerun={runTask}
			/>
		)
	}

	if (view.name === 'scripts') {
		return (
			<div className="relative flex flex-col h-screen bg-background">
				{/* Header */}
				<header className="flex items-center justify-between border-b px-3 py-2">
					<div className="flex items-center gap-2">
						<FileText className="size-5" />
						<span className="text-sm font-medium">Scripts</span>
					</div>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={() => setView({ name: 'chat' })}
						className="cursor-pointer"
						aria-label="Back to chat"
						title="Back to chat"
					>
						←
					</Button>
				</header>

				{/* Content */}
				<main className="flex-1 overflow-y-auto p-4">
					<ScriptLibrary
						onRunScript={handleRunScript}
						onEditScript={handleEditScript}
						onStartRecording={handleStartRecording}
							onSendToAI={handleSendToAI}
					/>
				</main>
			</div>
		)
	}

	if (view.name === 'script-editor') {
		return (
			<ScriptEditor
				scriptId={view.scriptId}
				onBack={() => setView({ name: 'scripts' })}
				onRunScript={handleRunScript}
			/>
		)
	}

	if (view.name === 'recording') {
		return (
			<div className="relative flex flex-col h-screen bg-background">
				{/* Header */}
				<header className="flex items-center justify-between border-b px-3 py-2">
					<div className="flex items-center gap-2">
						<FileText className="size-5" />
						<span className="text-sm font-medium">Recording</span>
					</div>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={() => setView({ name: 'scripts' })}
						className="cursor-pointer"
						aria-label="Back to scripts"
						title="Back to scripts"
					>
						←
					</Button>
				</header>

				{/* Content */}
				<main className="flex-1 overflow-y-auto p-4">
					<RecordPanel
						onStartRecording={() => {/* Recording starts automatically */}}
						onStopRecording={handleStopRecording}
					/>
				</main>
			</div>
		)
	}

	// --- Chat view ---

	const isRunning = status === 'running'
	const showEmptyState = !currentTask && history.length === 0 && !isRunning

	return (
		<div className="relative flex flex-col h-screen bg-background">
			<MotionOverlay active={isRunning} />
			{/* Header */}
			<header className="flex items-center justify-between border-b px-3 py-2">
				<div className="flex items-center gap-2">
					<Logo className="size-5" />
					<span className="text-sm font-medium">Page Agent Ext</span>
				</div>
				<div className="flex items-center gap-1">
					<StatusDot status={status} />
						<Button
							variant="ghost"
							size="icon-sm"
							onClick={() => setView({ name: 'scripts' })}
							className="cursor-pointer"
							aria-label="Scripts"
							title="Scripts"
						>
							<FileText className="size-3.5" />
						</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={() => setView({ name: 'history' })}
						className="cursor-pointer"
						aria-label="History"
						title="History"
					>
						<History className="size-3.5" />
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={() => setView({ name: 'config' })}
						className="cursor-pointer"
						aria-label="Settings"
						title="Settings"
					>
						<Settings className="size-3.5" />
					</Button>
				</div>
			</header>

			{/* Content */}
			<main className="flex-1 overflow-hidden flex flex-col">
				{/* Current task */}
				{currentTask && (
					<div className="border-b px-3 py-2 bg-muted/30">
						<div className="text-[10px] text-muted-foreground uppercase tracking-wide">Task</div>
						<div className="text-xs font-medium truncate" title={currentTask}>
							{currentTask}
						</div>
					</div>
				)}

				{/* History */}
				<div ref={historyRef} className="flex-1 overflow-y-auto p-3 space-y-2">
					{showEmptyState && <EmptyState />}

					{history.map((event, index) => (
						<EventCard key={index} event={event} />
					))}

					{/* Activity indicator at bottom */}
					{activity && <ActivityCard activity={activity} />}
				</div>
			</main>

			{/* Input */}
			<footer className="border-t p-3">
				<InputGroup className="relative rounded-lg">
					<InputGroupTextarea
						ref={textareaRef}
						placeholder="Describe your task... (Enter to send)"
						value={inputValue}
						onChange={(e) => setInputValue(e.target.value)}
						onKeyDown={handleKeyDown}
						disabled={isRunning}
						className="text-xs pr-12 min-h-10"
					/>
					<InputGroupAddon align="inline-end" className="absolute bottom-0 right-0">
						{isRunning ? (
							<InputGroupButton
								size="icon-sm"
								variant="destructive"
								onClick={handleStop}
								className="size-7"
								aria-label="Stop task"
								title="Stop task"
							>
								<Square className="size-3" />
							</InputGroupButton>
						) : (
							<InputGroupButton
								size="icon-sm"
								variant="default"
								onClick={() => handleSubmit()}
								disabled={!inputValue.trim()}
								className="size-7 cursor-pointer"
								aria-label="Send"
								title="Send"
							>
								<Send className="size-3" />
							</InputGroupButton>
						)}
					</InputGroupAddon>
				</InputGroup>
			</footer>

			{/* Execution Dialog */}
			{scriptToExecute && (
				<ExecutionDialog
					scriptName={scriptToExecute.name}
					onSelectMode={handleSelectExecutionMode}
					onCancel={handleCancelExecution}
				/>
			)}
		</div>
	)
}
