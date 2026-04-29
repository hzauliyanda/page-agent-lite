/**
 * Simple Script Executor - Use agent's execution capability
 *
 * This executes recorded scripts by reusing the same PAGE_CONTROL messages
 * that the AI agent uses. Simple and reliable.
 */

import type { ExecutionResult, RecordedOperation, StepResult } from '@/lib/scriptTypes'

type ExecutionMode = 'current-tab' | 'new-tab'

/**
 * Execute a recorded script
 */
export async function executeScriptWithAgent(
	script: string,
	mode: ExecutionMode
): Promise<ExecutionResult> {
	const startTime = Date.now()
	const results: StepResult[] = []

	try {
		console.log(`[ScriptExecutor] ========== STARTING EXECUTION ==========`)

		// Step 1: Parse the script
		const operations = parseScript(script)
		console.log(`[ScriptExecutor] ✅ Parsed ${operations.length} operations`)

		if (operations.length === 0) {
			return {
				success: false,
				successRate: 0,
				duration: 0,
				results: [],
				error: new Error('No operations found in script'),
			}
		}

		// Step 2: Get or create tab
		let tabId: number

		if (mode === 'new-tab') {
			const tab = await chrome.tabs.create({ url: 'about:blank' })
			tabId = tab.id!
		} else {
			const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
			tabId = tab.id!
		}

		console.log(`[ScriptExecutor] 📱 Using tab: ${tabId}`)

		// Step 3: Enable agent mask (show arrows)
		await chrome.storage.local.set({ isAgentRunning: true })
		await chrome.storage.local.set({ currentTabId: tabId })
		updateAgentHeartbeat()
		const heartbeatInterval = setInterval(updateAgentHeartbeat, 500)

		// Step 4: Handle goto operation
		if (operations[0]?.type === 'goto' && operations[0].value) {
			console.log(`[ScriptExecutor] 🌐 Navigating to ${operations[0].value}`)
			await chrome.tabs.update(tabId, { url: operations[0].value })
			console.log(`[ScriptExecutor] ⏳ Waiting for page to fully load...`)

			// Wait for page to load by polling document.readyState
			const maxWaitTime = 15000 // 15 seconds max
			const startTime = Date.now()

			while (Date.now() - startTime < maxWaitTime) {
				try {
					const result = await chrome.tabs.sendMessage(tabId, {
						type: 'PAGE_CONTROL',
						action: 'execute_javascript',
						payload: ['document.readyState'],
					})

					if (result && (result === 'complete' || result.includes('complete'))) {
						console.log(`[ScriptExecutor] ✅ Page fully loaded`)
						break
					}
				} catch (e) {
					// Page might not be ready yet
				}

				await sleep(500)
				console.log(`[ScriptExecutor] ⏳ Still waiting for page load... (${Math.round((Date.now() - startTime) / 1000)}s)`)
			}

			// Additional wait for dynamic content
			console.log(`[ScriptExecutor] ⏳ Waiting 2 more seconds for dynamic content...`)
			await sleep(2000)

			operations.shift()
		}

		// Step 5: Wait for DOM tree to be ready
		console.log(`[ScriptExecutor] 🌳 Waiting for DOM tree to be indexed...`)

		// Try to update tree first
		try {
			await chrome.tabs.sendMessage(tabId, {
				type: 'PAGE_CONTROL',
				action: 'update_tree',
				payload: [],
			})
			console.log(`[ScriptExecutor] ✅ DOM tree update initiated`)
		} catch (error) {
			console.warn(`[ScriptExecutor] ⚠️ Failed to initiate DOM tree update:`, error)
		}

		// Wait for DOM tree to be ready by polling
		const maxRetries = 20 // 20 * 500ms = 10 seconds max
		for (let i = 0; i < maxRetries; i++) {
			await sleep(500)

			try {
				const response = await chrome.tabs.sendMessage(tabId, {
					type: 'PAGE_CONTROL',
					action: 'get_browser_state',
					payload: [],
				})

				// If we get a successful response, DOM tree is ready
				if (response && response.success !== false) {
					console.log(`[ScriptExecutor] ✅ DOM tree is ready (attempt ${i + 1}/${maxRetries})`)
					break
				}
			} catch (error) {
				// Keep trying
				console.log(`[ScriptExecutor] ⏳ Waiting for DOM tree... (${i + 1}/${maxRetries})`)
			}
		}

		// Step 6: Execute each operation
		console.log(`[ScriptExecutor] ========== EXECUTING ${operations.length} STEPS ==========`)

		for (let i = 0; i < operations.length; i++) {
			const op = operations[i]
			console.log(`\n[ScriptExecutor] >>> STEP ${i + 1}/${operations.length}: ${op.type} <<<`)

			// Log operation details
			if (op.type === 'click' || op.type === 'fill' || op.type === 'selectOption' || op.type === 'scroll') {
				console.log(`[ScriptExecutor] Target XPath: ${op.xpath}`)
			}
			if (op.type === 'fill' || op.type === 'selectOption') {
				console.log(`[ScriptExecutor] Value: ${op.value}`)
			}

			try {
				const result = await executeOperation(op, tabId)
				results.push({
					step: op,
					status: 'success',
					result,
				})
				console.log(`[ScriptExecutor] ✅ SUCCESS: ${result}`)
			} catch (error) {
				const errorMsg = error instanceof Error ? error.message : String(error)

				// If DOM tree not ready, wait and retry once
				if (errorMsg.includes('DOM tree not indexed')) {
					console.log(`[ScriptExecutor] ⏳ DOM tree not ready, waiting and retrying...`)
					await sleep(2000)

					try {
						const result = await executeOperation(op, tabId)
						results.push({
							step: op,
							status: 'success',
							result,
						})
						console.log(`[ScriptExecutor] ✅ SUCCESS (retry): ${result}`)
						continue
					} catch (retryError) {
						const retryErrorMsg = retryError instanceof Error ? retryError.message : String(retryError)
						console.error(`[ScriptExecutor] ❌ FAILED (retry): ${retryErrorMsg}`)
						results.push({
							step: op,
							status: 'error',
							error: new Error(retryErrorMsg),
						})
					}
				} else {
					console.error(`[ScriptExecutor] ❌ FAILED: ${errorMsg}`)
					results.push({
						step: op,
						status: 'error',
						error: new Error(errorMsg),
					})
				}
				break
			}

			await sleep(500)
		}

		// Step 7: Disable agent mask
		console.log(`\n[ScriptExecutor] 🧹 Cleanup`)
		clearInterval(heartbeatInterval)
		await chrome.storage.local.set({ isAgentRunning: false })

		const duration = (Date.now() - startTime) / 1000
		const successCount = results.filter((r) => r.status === 'success').length
		const successRate = successCount / results.length

		console.log(`[ScriptExecutor] ========== DONE: ${successCount}/${results.length} successful ==========`)

		return {
			success: successCount === results.length,
			successRate,
			duration,
			results,
		}
	} catch (error) {
		console.error('[ScriptExecutor] ❌❌❌ FATAL ERROR ❌❌❌')
		console.error('[ScriptExecutor]', error)

		await chrome.storage.local.set({ isAgentRunning: false })

		return {
			success: false,
			successRate: 0,
			duration: (Date.now() - startTime) / 1000,
			results,
			error: error instanceof Error ? error : new Error(String(error)),
		}
	}
}

/**
 * Update agent heartbeat to keep mask visible
 */
function updateAgentHeartbeat() {
	chrome.storage.local.set({ agentHeartbeat: Date.now() })
}

/**
 * Execute a single operation
 */
async function executeOperation(op: RecordedOperation, tabId: number): Promise<string> {
	switch (op.type) {
		case 'click':
			return await executeClick(op.xpath, tabId)

		case 'fill':
			return await executeFill(op.xpath, op.value || '', tabId)

		case 'selectOption':
			return await executeSelectOption(op.xpath, op.value || '', tabId)

		case 'scroll':
			return await executeScroll(op.xpath, tabId)

		case 'waitForTimeout':
			return await executeWait(parseFloat(op.value || '0'))

		case 'evaluate':
			return await executeEvaluate(op.value || '', tabId)

		default:
			throw new Error(`Unknown operation type: ${op.type}`)
	}
}

/**
 * Wait for element to appear in DOM
 */
async function waitForElement(xpath: string, tabId: number, timeoutMs: number = 10000): Promise<void> {
	const startTime = Date.now()
	console.log(`[ScriptExecutor] 🔍 Waiting for element with XPath:`)
	console.log(`[ScriptExecutor]    ${xpath}`)

	// First, try to find the element immediately to check if XPath is valid
	try {
		const checkResult = await chrome.tabs.sendMessage(tabId, {
			type: 'PAGE_CONTROL',
			action: 'execute_javascript',
			payload: [`
				(() => {
					try {
						const result = document.evaluate('${xpath.replace(/'/g, "\\'")}', document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
						const element = result.singleNodeValue;
						if (element) {
							return {
								found: true,
								tagName: element.tagName,
								id: element.id,
								className: element.className,
								textContent: element.textContent ? element.textContent.substring(0, 50) : ''
							};
						} else {
							return { found: false, reason: 'No element matched' };
						}
					} catch (e) {
						return { found: false, reason: e.message };
					}
					return true;
				})()
			`],
		})

		console.log(`[ScriptExecutor] 📊 Element check result:`, JSON.stringify(checkResult))

		if (checkResult && checkResult.found) {
			console.log(`[ScriptExecutor] ✅ Element found immediately!`)
			return
		}
	} catch (e) {
		console.log(`[ScriptExecutor] ⚠️ Initial element check failed:`, e)
	}

	// Wait loop
	while (Date.now() - startTime < timeoutMs) {
		await sleep(500)

		try {
			const result = await chrome.tabs.sendMessage(tabId, {
				type: 'PAGE_CONTROL',
				action: 'execute_javascript',
				payload: [`
					(() => {
						const result = document.evaluate('${xpath.replace(/'/g, "\\'")}', document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
						return result.singleNodeValue !== null;
					})()
				`],
			})

			if (result === true || result === 'true') {
				console.log(`[ScriptExecutor] ✅ Element found after ${Math.round((Date.now() - startTime) / 1000)}s`)
				return
			}
		} catch (e) {
			// Element not ready yet
		}

		console.log(`[ScriptExecutor] ⏳ Still waiting... (${Math.round((Date.now() - startTime) / 1000)}s/${timeoutMs/1000}s)`)
	}

	throw new Error(`Element not found after ${timeoutMs}ms: ${xpath.substring(0, 60)}...`)
}

/**
 * Execute click using PAGE_CONTROL
 */
async function executeClick(xpath: string, tabId: number): Promise<string> {
	console.log(`[ScriptExecutor] 🎯 Executing click`)
	console.log(`[ScriptExecutor] XPath: ${xpath}`)

	// Wait for element to appear
	console.log(`[ScriptExecutor] ⏳ Waiting for element to appear...`)
	await waitForElement(xpath, tabId, 10000)

	const response = await chrome.tabs.sendMessage(tabId, {
		type: 'PAGE_CONTROL',
		action: 'click_element',
		payload: [xpath],
	})

	// Check response
	if (!response) {
		throw new Error('No response from content script')
	}

	// PageController returns {success: false, message: '...'}
	if (response.success === false) {
		throw new Error(response.message || 'Click failed')
	}

	return `Clicked ${xpath.substring(0, 40)}...`
}

/**
 * Execute fill using PAGE_CONTROL
 */
async function executeFill(xpath: string, value: string, tabId: number): Promise<string> {
	console.log(`[ScriptExecutor] 📝 Filling: "${value}"`)

	// Wait for element to appear
	await waitForElement(xpath, tabId, 10000)

	const response = await chrome.tabs.sendMessage(tabId, {
		type: 'PAGE_CONTROL',
		action: 'input_text',
		payload: [xpath, value],
	})

	if (!response?.success) {
		throw new Error(response?.message || 'Fill failed')
	}

	return `Filled: "${value}"`
}

/**
 * Execute selectOption using PAGE_CONTROL
 */
async function executeSelectOption(xpath: string, value: string, tabId: number): Promise<string> {
	console.log(`[ScriptExecutor] 📋 Selecting: "${value}"`)

	// Wait for element to appear
	await waitForElement(xpath, tabId, 10000)

	const response = await chrome.tabs.sendMessage(tabId, {
		type: 'PAGE_CONTROL',
		action: 'select_option',
		payload: [xpath, value],
	})

	if (!response?.success) {
		throw new Error(response?.message || 'Select option failed')
	}

	return `Selected: "${value}"`
}

/**
 * Execute scroll using PAGE_CONTROL
 */
async function executeScroll(xpath: string, tabId: number): Promise<string> {
	const response = await chrome.tabs.sendMessage(tabId, {
		type: 'PAGE_CONTROL',
		action: 'scroll',
		payload: [xpath],
	})

	if (!response?.success) {
		throw new Error(response?.message || 'Scroll failed')
	}

	return `Scrolled`
}

/**
 * Execute JavaScript using PAGE_CONTROL
 */
async function executeEvaluate(code: string, tabId: number): Promise<string> {
	const response = await chrome.tabs.sendMessage(tabId, {
		type: 'PAGE_CONTROL',
		action: 'execute_javascript',
		payload: [code],
	})

	if (!response?.success) {
		throw new Error(response?.message || 'Evaluate failed')
	}

	return `Executed`
}

/**
 * Execute wait
 */
async function executeWait(seconds: number): Promise<string> {
	await sleep(seconds * 1000)
	return `Waited ${seconds}s`
}

/**
 * Parse Playwright script
 */
function parseScript(code: string): RecordedOperation[] {
	const operations: RecordedOperation[] = []
	const lines = code.split('\n')

	for (const line of lines) {
		const trimmed = line.trim()

		// Skip empty lines, comments, imports
		if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) continue
		if (trimmed.startsWith('import') || trimmed.startsWith("test('")) continue
		if (trimmed === 'async ({ page }) => {' || trimmed === '});') continue

		// Parse operation
		const type = parseOperationType(trimmed)
		if (!type) continue

		const operation: RecordedOperation = {
			id: crypto.randomUUID(),
			type,
			xpath: '',
			timestamp: Date.now(),
		}

		// Extract parameters
		switch (type) {
			case 'goto':
				operation.value = extractGotoURL(trimmed) || ''
				break
			case 'click':
				operation.xpath = extractXPath(trimmed) || ''
				break
			case 'fill':
				operation.xpath = extractXPath(trimmed) || ''
				operation.value = extractValue(trimmed) || ''
				break
			case 'selectOption':
				operation.xpath = extractXPath(trimmed) || ''
				operation.value = extractValue(trimmed) || ''
				break
			case 'scroll':
				operation.xpath = extractXPath(trimmed) || ''
				break
			case 'waitForTimeout':
				operation.value = extractValue(trimmed) || '0'
				break
			case 'evaluate':
				operation.value = extractEvaluateScript(trimmed) || ''
				break
		}

		operations.push(operation)
	}

	return operations
}

function parseOperationType(line: string): RecordedOperation['type'] | null {
	if (line.includes('.goto(') || line.includes('page.goto(')) return 'goto'
	if (line.includes('.click(')) return 'click'
	if (line.includes('.fill(')) return 'fill'
	if (line.includes('.selectOption(')) return 'selectOption'
	if (line.includes('.scroll(')) return 'scroll'
	if (line.includes('.waitForTimeout(')) return 'waitForTimeout'
	if (line.includes('.evaluate(')) return 'evaluate'
	return null
}

function extractXPath(line: string): string | null {
	const match = line.match(/locator\(["']([^"']+)["']\)/)
	return match ? match[1] : null
}

function extractGotoURL(line: string): string | null {
	const match = line.match(/goto\(["']([^"']+)["']\)/)
	return match ? match[1] : null
}

function extractValue(line: string): string | null {
	// fill or selectOption
	const fillMatch = line.match(/\.fill\(['"]([^'"]+)['"]\)/)
	if (fillMatch) return fillMatch[1]

	const selectMatch = line.match(/\.selectOption\([^)]*?['"]([^'"]+)['"][^)]*?\)/)
	if (selectMatch) return selectMatch[1]

	// waitForTimeout (milliseconds to seconds)
	const timeoutMatch = line.match(/waitForTimeout\((\d+)\)/)
	if (timeoutMatch) return (parseInt(timeoutMatch[1]) / 1000).toString()

	return null
}

function extractEvaluateScript(line: string): string | null {
	const match = line.match(/evaluate\(['"]([^'"]+)['"]\)/)
	return match ? match[1] : null
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms))
}
