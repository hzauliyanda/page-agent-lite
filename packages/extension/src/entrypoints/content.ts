import { initPageController } from '@/agent/RemotePageController.content'
import { initScriptRecorder } from '@/agent/ScriptRecorder.content'

const DEBUG_PREFIX = '[Content]'

export default defineContentScript({
	matches: ['<all_urls>'],
	runAt: 'document_end',

	main() {
		console.debug(`${DEBUG_PREFIX} Loaded on ${window.location.href}`)
		initPageController()
		initScriptRecorder()

		// Listen for script executor messages
		chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
			// Respond to PING to check if content script is loaded
			if (message.type === 'PING') {
				sendResponse({ status: 'ok' })
				return true
			}

			if (message.type === 'SCRIPT_EXECUTOR_EXECUTE') {
				console.log(`${DEBUG_PREFIX} Executing script code:`, message.code?.substring(0, 100))

				try {
					const result = eval(message.code)
					console.log(`${DEBUG_PREFIX} Script execution result:`, result)
					sendResponse(result)
				} catch (error) {
					console.error(`${DEBUG_PREFIX} Script execution error:`, error)
					sendResponse({
						success: false,
						error: (error as Error).message,
					})
				}
				return true // async response
			}

			// Execute full script
			if (message.type === 'SCRIPT_EXECUTION_RUN') {
				console.log(`${DEBUG_PREFIX} Running script with ${message.payload.operations.length} operations`)

				executeOperations(message.payload.operations)
					.then((result) => {
						console.log(`${DEBUG_PREFIX} Script execution result:`, result)
						sendResponse({ type: 'SCRIPT_EXECUTION_RESULT', payload: result })
					})
					.catch((error) => {
						console.error(`${DEBUG_PREFIX} Script execution error:`, error)
						sendResponse({
							type: 'SCRIPT_EXECUTION_RESULT',
							payload: {
								success: false,
								successRate: 0,
								duration: 0,
								results: [],
								error: (error as Error).message,
							},
						})
					})

				return true // async response
			}

			return false
		})

		// if auth token matches, expose agent to page
		chrome.storage.local.get('PageAgentExtUserAuthToken').then((result) => {
			// extension side token.
			// @note this is isolated world. it is safe to assume user script cannot access it
			const extToken = result.PageAgentExtUserAuthToken
			if (!extToken) return

			// page side token
			const pageToken = localStorage.getItem('PageAgentExtUserAuthToken')
			if (!pageToken) return

			if (pageToken !== extToken) return

			console.log('[PageAgentExt]: Auth tokens match. Exposing agent to page.')

			// add isolated world script
			exposeAgentToPage().then(
				// add main-world script
				() => injectScript('/main-world.js')
			)
		})
	},
})

/**
 * Execute operations in the page
 */
async function executeOperations(operations: any[]): Promise<any> {
	const results = []
	const startTime = Date.now()

	for (let i = 0; i < operations.length; i++) {
		const op = operations[i]
		console.log(`${DEBUG_PREFIX} Executing step ${i + 1}/${operations.length}: ${op.type}`)

		try {
			let result: string

			switch (op.type) {
				case 'click':
					result = await executeClick(op.xpath)
					break

				case 'fill':
					result = await executeFill(op.xpath, op.value || '')
					break

				case 'selectOption':
					result = await executeSelectOption(op.xpath, op.value || '')
					break

				case 'waitForTimeout':
					result = await executeWait(parseFloat(op.value || '0'))
					break

				case 'goto':
					result = `Navigated to ${op.value}`
					break

				default:
					throw new Error(`Unknown operation type: ${op.type}`)
			}

			results.push({
				step: op,
				status: 'success',
				result,
			})

			console.log(`${DEBUG_PREFIX} Step ${i + 1} succeeded`)

			// Small delay between operations
			await sleep(500)
		} catch (error) {
			const errorMsg = error instanceof Error ? error.message : String(error)
			console.error(`${DEBUG_PREFIX} Step ${i + 1} failed:`, errorMsg)
			results.push({
				step: op,
				status: 'error',
				error: new Error(errorMsg),
			})
			break // Stop on first error
		}
	}

	const duration = (Date.now() - startTime) / 1000
	const successCount = results.filter((r) => (r as any).status === 'success').length

	return {
		success: successCount === results.length,
		successRate: successCount / results.length,
		duration,
		results,
	}
}

async function executeClick(xpath: string): Promise<string> {
	const result = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null)
	const element = result.singleNodeValue

	if (!element) {
		throw new Error(`Element not found: ${xpath}`)
	}

	;(element as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' })
	await sleep(200)

	;(element as HTMLElement).click()

	return `Clicked ${element.tagName}`
}

async function executeFill(xpath: string, value: string): Promise<string> {
	const result = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null)
	const element = result.singleNodeValue

	if (!element) {
		throw new Error(`Element not found: ${xpath}`)
	}

	const input = element as HTMLInputElement
	input.focus()
	await sleep(100)

	input.value = value
	input.dispatchEvent(new Event('input', { bubbles: true }))
	input.dispatchEvent(new Event('change', { bubbles: true }))

	return `Filled: ${value}`
}

async function executeSelectOption(xpath: string, value: string): Promise<string> {
	const result = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null)
	const element = result.singleNodeValue

	if (!element) {
		throw new Error(`Element not found: ${xpath}`)
	}

	const select = element as HTMLSelectElement
	const options = Array.from(select.options)
	const option = options.find((opt) => opt.text === value || opt.value === value)

	if (!option) {
		throw new Error(`Option not found: ${value}`)
	}

	select.value = option.value
	select.dispatchEvent(new Event('change', { bubbles: true }))

	return `Selected: ${value}`
}

async function executeWait(seconds: number): Promise<string> {
	await sleep(seconds * 1000)
	return `Waited ${seconds}s`
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms))
}

async function exposeAgentToPage() {
	const { MultiPageAgent } = await import('@/agent/MultiPageAgent')
	console.log('[PageAgentExt]: MultiPageAgent loaded')

	/**
		 * singleton MultiPageAgent to handle requests from the page
		 */
	let multiPageAgent: InstanceType<typeof MultiPageAgent> | null = null

	window.addEventListener('message', async (e) => {
		if (e.source !== window) return

		const data = e.data
		if (typeof data !== 'object' || data === null) return
		if (data.channel !== 'PAGE_AGENT_EXT_REQUEST') return

		const { action, payload, id } = data

		switch (action) {
			case 'execute': {
				// singleton check
				if (multiPageAgent && multiPageAgent.status === 'running') {
					window.postMessage(
						{
							channel: 'PAGE_AGENT_EXT_RESPONSE',
							id,
							action: 'execute_result',
							error: 'Agent is already running a task. Please wait until it finishes.',
						},
						'*'
					)
					return
				}

				try {
					const { task, config } = payload
					const { systemInstruction, ...agentConfig } = config

					// Dispose old instance before creating new one
					multiPageAgent?.dispose()

					multiPageAgent = new MultiPageAgent({
						...agentConfig,
						instructions: systemInstruction ? { system: systemInstruction } : undefined,
					})

					// events

					multiPageAgent.addEventListener('statuschange', (event) => {
						if (!multiPageAgent) return
						window.postMessage(
							{
								channel: 'PAGE_AGENT_EXT_RESPONSE',
								id,
								action: 'status_change_event',
								payload: multiPageAgent.status,
							},
							'*'
						)
					})

					multiPageAgent.addEventListener('activity', (event) => {
						if (!multiPageAgent) return
						window.postMessage(
							{
								channel: 'PAGE_AGENT_EXT_RESPONSE',
								id,
								action: 'activity_event',
								payload: (event as CustomEvent).detail,
							},
							'*'
						)
					})

					multiPageAgent.addEventListener('historychange', (event) => {
						if (!multiPageAgent) return
						window.postMessage(
							{
								channel: 'PAGE_AGENT_EXT_RESPONSE',
								id,
								action: 'history_change_event',
								payload: multiPageAgent.history,
							},
							'*'
						)
					})

					// result

					const result = await multiPageAgent.execute(task)

					window.postMessage(
						{
							channel: 'PAGE_AGENT_EXT_RESPONSE',
							id,
							action: 'execute_result',
							payload: result,
						},
						'*'
					)
				} catch (error) {
					window.postMessage(
						{
							channel: 'PAGE_AGENT_EXT_RESPONSE',
							id,
							action: 'execute_result',
							error: (error as Error).message,
						},
						'*'
					)
				}

				break
			}

			case 'stop': {
				multiPageAgent?.stop()
				break
			}

			default:
				console.warn(`${DEBUG_PREFIX} Unknown action from page:`, action)
				break
		}
	})
}
