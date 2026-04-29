import { handlePageControlMessage } from '@/agent/RemotePageController.background'
import { handleTabControlMessage, setupTabEventsPort } from '@/agent/TabsController.background'
import { executeScriptWithAgent } from '@/lib/scriptExecutor'

export default defineBackground(() => {
	console.log('[Background] Service Worker started')

	// tab change events
	setupTabEventsPort()

	// generate user auth token
	chrome.storage.local.get('PageAgentExtUserAuthToken').then((result) => {
		if (result.PageAgentExtUserAuthToken) return

		const userAuthToken = crypto.randomUUID()
		chrome.storage.local.set({ PageAgentExtUserAuthToken: userAuthToken })
	})

	// message proxy
	chrome.runtime.onMessage.addListener((message, sender, sendResponse): true | undefined => {
		if (message.type === 'TAB_CONTROL') {
			return handleTabControlMessage(message, sender, sendResponse)
		} else if (message.type === 'PAGE_CONTROL') {
			return handlePageControlMessage(message, sender, sendResponse)
		} else if (message.type === 'SCRIPT_EXECUTION_REQUEST') {
			console.log('[Background] Received script execution request')

			// Execute script
			executeScriptWithAgent(message.payload.script, message.payload.mode)
				.then((result) => {
					console.log('[Background] Execution completed:', result)
					sendResponse({ type: 'SCRIPT_EXECUTION_RESULT', payload: result })
				})
				.catch((error) => {
					console.error('[Background] Execution failed:', error)
					sendResponse({
						type: 'SCRIPT_EXECUTION_RESULT',
						payload: {
							success: false,
							successRate: 0,
							duration: 0,
							results: [],
							error: error instanceof Error ? error.message : String(error),
						},
					})
				})

			return true // Async response
		} else {
			sendResponse({ error: 'Unknown message type' })
			return
		}
	})

	// external messages (from localhost launcher page via externally_connectable)
	chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
		if (message.type === 'OPEN_HUB') {
			openOrFocusHubTab(message.wsPort).then(() => {
				if (sender.tab?.id) chrome.tabs.remove(sender.tab.id)
				sendResponse({ ok: true })
			})
			return true
		}
	})

	// setup
	chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})
})

async function openOrFocusHubTab(wsPort: number) {
	const hubUrl = chrome.runtime.getURL('hub.html')
	const existing = await chrome.tabs.query({ url: `${hubUrl}*` })

	if (existing.length > 0 && existing[0].id) {
		await chrome.tabs.update(existing[0].id, {
			active: true,
			url: `${hubUrl}?ws=${wsPort}`,
		})
		return
	}

	await chrome.tabs.create({ url: `${hubUrl}?ws=${wsPort}`, pinned: true })
}
