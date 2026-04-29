/**
 * content script for RemotePageController
 */
import { PageController } from '@page-agent/page-controller'

export function initPageController() {
	let pageController: PageController | null = null
	let intervalID: number | null = null
	let isTreeIndexed = false
	let indexingPromise: Promise<void> | null = null

	const myTabIdPromise = chrome.runtime
		.sendMessage({ type: 'PAGE_CONTROL', action: 'get_my_tab_id' })
		.then((response) => {
			return (response as { tabId: number | null }).tabId
		})
		.catch((error) => {
			console.error('[RemotePageController.ContentScript]: Failed to get my tab id', error)
			return null
		})

	function getPC(): PageController {
		if (!pageController) {
			pageController = new PageController({
				enableMask: false,
				viewportExpansion: 400,
			})
			// Reset indexed flag when creating new instance
			isTreeIndexed = false
		}
		return pageController
	}

	// Ensure DOM tree is indexed before performing actions
	async function ensureTreeIndexed(): Promise<void> {
		if (isTreeIndexed) {
			return
		}

		// If already indexing, wait for it
		if (indexingPromise) {
			return indexingPromise
		}

		// Start indexing
		indexingPromise = (async () => {
			try {
				console.log('[RemotePageController.ContentScript]: Indexing DOM tree...')
				const pc = getPC()
				await pc.updateTree()
				isTreeIndexed = true
				console.log('[RemotePageController.ContentScript]: DOM tree indexed successfully')
			} catch (error) {
				console.error('[RemotePageController.ContentScript]: Failed to index DOM tree:', error)
				// Don't set isTreeIndexed = true on error, so we'll retry next time
			} finally {
				indexingPromise = null
			}
		})()

		return indexingPromise
	}

	intervalID = window.setInterval(async () => {
		const agentHeartbeat = (await chrome.storage.local.get('agentHeartbeat')).agentHeartbeat
		const now = Date.now()
		const agentInTouch = typeof agentHeartbeat === 'number' && now - agentHeartbeat < 2_000

		const isAgentRunning = (await chrome.storage.local.get('isAgentRunning')).isAgentRunning
		const currentTabId = (await chrome.storage.local.get('currentTabId')).currentTabId

		const shouldShowMask = isAgentRunning && agentInTouch && currentTabId === (await myTabIdPromise)

		if (shouldShowMask) {
			const pc = getPC()
			pc.initMask()
			await pc.showMask()
		} else {
			// await getPC().hideMask()
			if (pageController) {
				pageController.hideMask()
				pageController.cleanUpHighlights()
			}
		}

		if (!isAgentRunning && agentInTouch) {
			if (pageController) {
				pageController.dispose()
				pageController = null
			}
		}
	}, 500)

	chrome.runtime.onMessage.addListener((message, sender, sendResponse): true | undefined => {
		if (message.type !== 'PAGE_CONTROL') {
			// sendResponse({
			// 	success: false,
			// 	error: `[RemotePageController.ContentScript]: Invalid message type: ${message.type}`,
			// })
			return
		}

		const { action, payload } = message
		const methodName = getMethodName(action)

		// For DOM operations, ensure tree is indexed first
		const isDomAction = [
			'click_element',
			'input_text',
			'select_option',
			'scroll',
			'scroll_horizontally',
		].includes(action)

		const executeAction = async () => {
			if (isDomAction) {
				await ensureTreeIndexed()
			}

			const pc = getPC() as any
			return await pc[methodName](...(payload || []))
		}

		executeAction()
			.then((result: any) => sendResponse(result))
			.catch((error: any) =>
				sendResponse({
					success: false,
					message: error instanceof Error ? error.message : String(error),
				})
			)

		return true
	})

	// Reset tree indexed flag when page navigates
	const resetTreeFlag = () => {
		isTreeIndexed = false
		console.log('[RemotePageController.ContentScript]: Page navigation detected, resetting tree indexed flag')
	}

	// Listen for navigation events
	window.addEventListener('popstate', resetTreeFlag)
	window.addEventListener('hashchange', resetTreeFlag)

	// Override pushState and replaceState to detect SPA navigation
	const originalPushState = history.pushState
	const originalReplaceState = history.replaceState

	history.pushState = function (...args) {
		originalPushState.apply(this, args)
		resetTreeFlag()
	}

	history.replaceState = function (...args) {
		originalReplaceState.apply(this, args)
		resetTreeFlag()
	}

}

function getMethodName(action: string): string {
	switch (action) {
		case 'get_last_update_time':
			return 'getLastUpdateTime' as const
		case 'get_browser_state':
			return 'getBrowserState' as const
		case 'update_tree':
			return 'updateTree' as const
		case 'clean_up_highlights':
			return 'cleanUpHighlights' as const

		// DOM actions

		case 'click_element':
			return 'clickElement' as const
		case 'input_text':
			return 'inputText' as const
		case 'select_option':
			return 'selectOption' as const
		case 'scroll':
			return 'scroll' as const
		case 'scroll_horizontally':
			return 'scrollHorizontally' as const
		case 'execute_javascript':
			return 'executeJavascript' as const

		default:
			return action
	}
}
