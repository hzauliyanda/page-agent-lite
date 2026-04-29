/**
 * Local Script Executor for Page Agent Extension
 *
 * Usage:
 * 1. Export script from extension as .spec.ts file
 * 2. Run: node scripts/run-script.js path/to/script.spec.ts
 * 3. Or with mode: node scripts/run-script.js path/to/script.spec.ts --headless
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

// Parse command line arguments
const scriptPath = process.argv[2];
const headless = process.argv.includes('--headless');

if (!scriptPath) {
	console.error('❌ Usage: node scripts/run-script.js <script-path> [--headless]');
	console.error('   Example: node scripts/run-script.js my-script.spec.ts');
	process.exit(1);
}

if (!fs.existsSync(scriptPath)) {
	console.error(`❌ Script file not found: ${scriptPath}`);
	process.exit(1);
}

// Read the script file
const scriptContent = fs.readFileSync(scriptPath, 'utf8');

console.log('📜 Script Executor');
console.log('=' .repeat(50));
console.log(`📄 Script: ${scriptPath}`);
console.log(`🔍 Headless: ${headless ? 'Yes' : 'No'}`);
console.log('=' .repeat(50));

// Parse the script to extract URL and operations
function parseScript(content) {
	const operations = [];

	// Extract URL (first goto call)
	const gotoMatch = content.match(/await page\.goto\(['"]([^'"]+)['"]\)/);
	if (!gotoMatch) {
		throw new Error('No page.goto() call found in script');
	}
	const startUrl = gotoMatch[1];

	// Extract all operations
	const lines = content.split('\n');
	for (const line of lines) {
		const trimmed = line.trim();

		if (trimmed.includes('await page.locator')) {
			// Extract xpath
			const xpathMatch = trimmed.match(/locator\(["']([^"']+)["']\)/);
			if (!xpathMatch) continue;

			const xpath = xpathMatch[1];

			// Extract operation type
			if (trimmed.includes('.click()')) {
				operations.push({
					type: 'click',
					xpath,
					line: trimmed,
				});
			} else if (trimmed.includes('.fill(')) {
				const valueMatch = trimmed.match(/\.fill\(['"]([^'"]+)['"]\)/);
				operations.push({
					type: 'fill',
					xpath,
					value: valueMatch ? valueMatch[1] : '',
					line: trimmed,
				});
			} else if (trimmed.includes('.selectOption(')) {
				const valueMatch = trimmed.match(/\.selectOption\([^)]*?['"]([^'"]+)['"][^)]*?\)/);
				operations.push({
					type: 'selectOption',
					xpath,
					value: valueMatch ? valueMatch[1] : '',
					line: trimmed,
				});
			}
		} else if (trimmed.includes('waitForTimeout(')) {
			const timeoutMatch = trimmed.match(/waitForTimeout\((\d+)\)/);
			if (timeoutMatch) {
				operations.push({
					type: 'waitForTimeout',
					value: parseInt(timeoutMatch[1]) / 1000,
					line: trimmed,
				});
			}
		}
	}

	return { startUrl, operations };
}

// Execute operations
async function executeScript(scriptPath, headless) {
	const content = fs.readFileSync(scriptPath, 'utf8');
	const { startUrl, operations } = parseScript(content);

	console.log(`\n🎯 Start URL: ${startUrl}`);
	console.log(`📋 Operations: ${operations.length}`);
	console.log('');

	// Launch browser
	console.log('🚀 Launching browser...');
	const browser = await chromium.launch({
		headless,
		slowMo: 100, // Slow down by 100ms between operations
	});

	const context = await browser.newContext({
		viewport: { width: 1280, height: 720 },
	});

	const page = await context.newPage();

	try {
		// Navigate to start URL
		console.log(`\n1️⃣ Navigating to: ${startUrl}`);
		await page.goto(startUrl, { waitUntil: 'networkidle' });
		console.log('   ✅ Page loaded');

		// Execute each operation
		for (let i = 0; i < operations.length; i++) {
			const op = operations[i];
			console.log(`\n${i + 2}️⃣ Executing: ${op.type}`);

			try {
				switch (op.type) {
					case 'click':
						const element = await page.locator(`xpath=${op.xpath}`).first();
						await element.click();
						console.log(`   ✅ Clicked element`);
						break;

					case 'fill':
						await page.locator(`xpath=${op.xpath}`).first().fill(op.value);
						console.log(`   ✅ Filled: "${op.value}"`);
						break;

					case 'selectOption':
						await page.locator(`xpath=${op.xpath}`).first().selectOption({ label: op.value });
						console.log(`   ✅ Selected: "${op.value}"`);
						break;

					case 'waitForTimeout':
						await page.waitForTimeout(op.value * 1000);
						console.log(`   ⏱ Waited ${op.value}s`);
						break;
				}

				// Small delay between operations
				await page.waitForTimeout(300);
			} catch (error) {
				console.error(`   ❌ Error: ${error.message}`);
				console.error(`   📝 Code: ${op.line}`);

				if (!headless) {
					console.log('\n⚠️  Script failed, but browser stays open for inspection.');
					console.log('Press Ctrl+C to exit...');
					await new Promise(() => {}); // Keep running
				}

				throw error;
			}
		}

		console.log('\n' + '='.repeat(50));
		console.log('✅ Script executed successfully!');
		console.log('='.repeat(50));

		if (!headless) {
			console.log('\n✨ Browser will stay open for 10 seconds for you to inspect...');
			await page.waitForTimeout(10000);
		}
	} catch (error) {
		console.error('\n' + '='.repeat(50));
		console.error('❌ Script execution failed!');
		console.error('='.repeat(50));
		console.error(error);
		throw error;
	} finally {
		await browser.close();
		console.log('\n👋 Browser closed');
	}
}

// Run
executeScript(scriptPath, headless)
	.then(() => {
		console.log('\n✅ Done!');
		process.exit(0);
	})
	.catch((error) => {
		console.error('\n❌ Error:', error.message);
		process.exit(1);
	});
