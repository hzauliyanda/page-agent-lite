import type { RecordedOperation, RecordingState } from './scriptTypes'

/**
 * Generate Playwright TypeScript code from a recording state
 * @param state - The recording state containing operations
 * @returns Playwright TypeScript code string
 */
export function generatePlaywrightCode(state: RecordingState): string {
	return generateCodeFromOperations(state.operations, state.startUrl)
}

/**
 * Generate Playwright TypeScript code from operations array
 * @param operations - Array of recorded operations
 * @param url - Starting URL for the script
 * @returns Playwright TypeScript code string
 */
export function generateCodeFromOperations(
	operations: RecordedOperation[],
	url: string
): string {
	// Optimize operations: merge consecutive fill operations on same element
	const optimized = mergeConsecutiveFills(operations)

	let code = `import { test } from '@playwright/test';\n\n`
	code += `test('Recording', async ({ page }) => {\n`
	code += `  await page.goto('${url}');\n\n`

	optimized.forEach((op) => {
		code += generateOperationCode(op)
	})

	code += `});\n`
	return code
}

/**
 * Merge consecutive fill operations on the same element
 * Keeps only the last value for each element
 */
function mergeConsecutiveFills(operations: RecordedOperation[]): RecordedOperation[] {
	const result: RecordedOperation[] = []

	for (const op of operations) {
		// If this is a fill operation and the last operation was also a fill on the same element
		if (
			op.type === 'fill' &&
			result.length > 0 &&
			result[result.length - 1].type === 'fill' &&
			result[result.length - 1].xpath === op.xpath
		) {
			// Replace the previous fill with this one (keep the latest value)
			result[result.length - 1] = op
			console.log(`[codeGenerator] Merged fill operation: "${op.value}"`)
		} else {
			// Keep all other operations as is
			result.push(op)
		}
	}

	return result
}

/**
 * Generate Playwright code for a single operation
 * @param op - The recorded operation
 * @returns Playwright code string for this operation
 */
export function generateOperationCode(op: RecordedOperation): string {
	switch (op.type) {
		case 'goto':
			return `  await page.goto('${op.value}');\n`

		case 'click':
			return `  await page.locator("${op.xpath}").click();\n`

		case 'fill':
			return `  await page.locator("${op.xpath}").fill('${op.value}');\n`

		case 'selectOption':
			return `  await page.locator("${op.xpath}").selectOption({ label: '${op.value}' });\n`

		case 'scroll':
			return `  await page.locator("${op.xpath}").scroll();\n`

		case 'waitForTimeout':
			const timeout = parseInt(op.value || '0') * 1000
			return `  await page.waitForTimeout(${timeout});\n`

		case 'evaluate':
			return `  await page.evaluate('${op.value}');\n`

		case 'setInputFiles':
			return `  await page.locator("${op.xpath}").setInputFiles('${op.value}');\n`

		default:
			console.warn(`[codeGenerator] Unknown operation type: ${(op as any).type}`)
			return `  // Unknown operation: ${(op as any).type}\n`
	}
}

/**
 * Extract operation type from Playwright code line
 * @param line - A line of Playwright code
 * @returns The operation type or null if not recognized
 */
export function parseOperationType(line: string): RecordedOperation['type'] | null {
	const trimmed = line.trim()

	if (trimmed.startsWith('await page.goto(')) return 'goto'
	if (trimmed.includes('.click(')) return 'click'
	if (trimmed.includes('.fill(')) return 'fill'
	if (trimmed.includes('.selectOption(')) return 'selectOption'
	if (trimmed.includes('.scroll(')) return 'scroll'
	if (trimmed.includes('.waitForTimeout(')) return 'waitForTimeout'
	if (trimmed.includes('.evaluate(')) return 'evaluate'
	if (trimmed.includes('.setInputFiles(')) return 'setInputFiles'

	return null
}

/**
 * Extract XPath from Playwright locator
 * @param code - Code line containing locator
 * @returns XPath string or null
 */
export function extractXPath(code: string): string | null {
	const locatorMatch = code.match(/locator\(["']([^"']+)["']\)/)
	if (locatorMatch) return locatorMatch[1]
	return null
}

/**
 * Extract URL from page.goto call
 * @param code - Code line containing goto
 * @returns URL string or null
 */
export function extractGotoURL(code: string): string | null {
	const gotoMatch = code.match(/goto\(["']([^"']+)["']\)/)
	if (gotoMatch) return gotoMatch[1]
	return null
}

/**
 * Extract value from fill/selectOption/setInputFiles calls
 * @param code - Code line containing the value
 * @returns Value string or null
 */
export function extractValue(code: string): string | null {
	// Match value in quotes
	const match = code.match(/(?:fill|selectOption|setInputFiles)\([^,]+,\s*["']([^"']+)["']\)/)
	if (match) return match[1]

	// Check for waitForTimeout with number
	const timeoutMatch = code.match(/waitForTimeout\((\d+)\)/)
	if (timeoutMatch) return (parseInt(timeoutMatch[1]) / 1000).toString()

	return null
}

/**
 * Extract script from page.evaluate call
 * @param code - Code line containing evaluate
 * @returns Script string or null
 */
export function extractEvaluateScript(code: string): string | null {
	const match = code.match(/evaluate\(["']([^"']+)["']\)/)
	if (match) return match[1]
	return null
}
