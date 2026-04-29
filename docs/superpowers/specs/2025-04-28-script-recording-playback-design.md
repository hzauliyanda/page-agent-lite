# Script Recording and Playback Feature Design

**Date:** 2025-04-28
**Status:** Design Approved
**Author:** Claude + User

## Overview

Add a **script recording and playback** feature to Page Agent Lite that allows users to:
1. Record manual browser operations (click, input, scroll, navigation, etc.)
2. Automatically generate Playwright TypeScript code with smart XPath-based element locators
3. Save, edit, version, and manage recorded scripts
4. Execute scripts either in new tabs (recommended) or current tab

## Requirements

### Functional Requirements
- [ ] Record all user operations: click, input text, dropdown selection, scroll, navigation, wait, JavaScript execution, file upload
- [ ] Generate Playwright TypeScript code with smart XPath locators (prioritize element attributes over text)
- [ ] Include starting URL as the first step (page.goto)
- [ ] Support two execution modes: New Tab (recommended) and Current Tab
- [ ] Provide full script management: save, edit, delete, duplicate, version history
- [ ] Real-time display of captured operations during recording
- [ ] Export scripts as `.ts` files for use with real Playwright

### Non-Functional Requirements
- [ ] Zero deployment: Use browser's built-in IndexedDB for storage
- [ ] No external services required
- [ ] Script execution should not require LLM calls (direct tool mapping)

## Architecture

### System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    SidePanel UI                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ RecordPanel  │  │ ScriptEditor │  │ ScriptLibrary│  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                          │
                          │ chrome.runtime.messages
                          ▼
┌─────────────────────────────────────────────────────────┐
│              Content Script (Recorder)                   │
│  ┌──────────────────────────────────────────────────┐   │
│  │ EventListener - 监听 DOM 事件                     │   │
│  │  - click, input, change, scroll, navigation      │   │
│  │  - 提取元素信息 + 生成 XPath                       │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
                          │
                          │ 存储脚本
                          ▼
┌─────────────────────────────────────────────────────────┐
│              IndexedDB (Script Library)                 │
│  scripts: { id, name, code, createdAt, versions[] }     │
└─────────────────────────────────────────────────────────┘
                          │
                          │ 执行脚本
                          ▼
┌─────────────────────────────────────────────────────────┐
│           ScriptExecutor (复用 PageAgent)               │
│  解析 Playwright 代码 → 调用 PageAgent 工具             │
└─────────────────────────────────────────────────────────┘
```

## Recording Flow

### 1. Recording Start
1. User clicks "Start Recording" button in SidePanel
2. Record current page URL as `startUrl`
3. Clear previous recording buffer
4. Start DOM event listeners in content script
5. Show "Recording..." indicator in UI

### 2. Event Capture

For each user operation, capture:

| Operation | Recorded Data | Generated Playwright Code |
|-----------|--------------|---------------------------|
| **Navigation** | New URL | `await page.goto('https://...')` |
| **Click** | Element XPath | `await page.locator('xpath').click()` |
| **Input** | Element XPath + value | `await page.locator('xpath').fill('value')` |
| **Dropdown** | Element XPath + option text | `await page.locator('xpath').selectOption({label: '...'})` |
| **Scroll** | Direction + distance + element | `await page.locator('xpath').scroll()` |
| **Wait** | Duration in seconds | `await page.waitForTimeout(1000)` |
| **JS Execute** | Code string | `await page.evaluate('...')` |
| **File Upload** | Element XPath + filename | `await page.locator('xpath').setInputFiles('...')` |

### 3. Smart XPath Generation

**Priority Order (high to low):**

```typescript
1. Unique ID
   "//button[@id='submit-btn']"

2. Name attribute (form elements)
   "//input[@name='username']"

3. ARIA attributes
   "//button[@aria-label='登录']"
   "//div[@role='button' and @aria-expanded='false']"

4. data-* attributes
   "//button[@data-testid='login-submit']"
   "//div[@data-component='header']//button[@type='submit']"

5. Class + type combination
   "//button[@type='submit' and contains(@class, 'btn-primary')]"

6. Form attributes
   "//input[@type='email' and @required='true']"

7. Text content (last resort, marked as unstable)
   "//button[contains(text(), '提交')]"
```

**Algorithm:**
```typescript
function generateSmartXPath(element: HTMLElement): string {
  // 1. Check ID
  if (element.id) return `//${element.tagName.toLowerCase()}[@id='${element.id}']`

  // 2. Check name for form elements
  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
    if (element.name) return `//${element.tagName.toLowerCase()}[@name='${element.name}']`
    if (element.type) return `//${element.tagName.toLowerCase()}[@type='${element.type}']`
  }

  // 3. Check ARIA attributes
  const ariaLabel = element.getAttribute('aria-label')
  if (ariaLabel) return `//${element.tagName.toLowerCase()}[@aria-label='${ariaLabel}']`

  // 4. Check data-* attributes
  const dataTestId = element.getAttribute('data-testid')
  if (dataTestId) return `//${element.tagName.toLowerCase()}[@data-testid='${dataTestId}']`

  // 5. Combine multiple attributes
  const attrs = []
  if (element.className) attrs.push(`contains(@class, '${getFirstClass(element.className)}')`)
  if (element.getAttribute('role')) attrs.push(`@role='${element.getAttribute('role')}'`)
  if (attrs.length > 0) return `//${element.tagName.toLowerCase()}[${attrs.join(' and ')}]`

  // 6. Fallback to text
  const text = element.textContent?.trim()
  if (text) return `//${element.tagName.toLowerCase()}[contains(text(), '${text.substring(0, 20)}')]`

  // 7. Use parent path
  return generateParentPath(element)
}
```

### 4. Recording Stop
1. User clicks "Stop Recording"
2. Generate complete Playwright TypeScript code:
   - Import statements
   - Test function wrapper
   - page.goto(startUrl) as first step
   - All operations using smart XPaths
3. Save to IndexedDB with metadata
4. Open script editor for review/edit

## Data Storage

### IndexedDB Schema

```typescript
interface PageAgentDB extends DBSchema {
  sessions: { ... },  // Existing AI sessions

  recordedScripts: {
    key: string
    value: RecordedScript
    indexes: {
      'by-created': number
      'by-name': string
    }
  }
}

interface RecordedScript {
  id: string                    // UUID
  name: string                  // e.g., "Login Test v2"
  description?: string          // Optional description
  startUrl: string              // Starting URL
  code: string                  // Full Playwright TypeScript code
  language: 'typescript'        // Fixed, for future extension
  createdAt: number             // Creation timestamp
  updatedAt: number             // Last update timestamp

  // Version history
  versions: ScriptVersion[]

  // Metadata
  metadata: {
    stepsCount: number          // Number of operations
    estimatedDuration: number   // Estimated duration (seconds)
    tags?: string[]             // e.g., ['login', 'form']
    lastExecutedAt?: number     // Last execution time
    executionCount: number      // Execution count
    successRate: number         // Success rate (0-1)
  }
}

interface ScriptVersion {
  id: string
  code: string
  description?: string          // Version notes
  createdAt: number
  createdBy: 'user' | 'auto'    // User edited or auto-recorded
}
```

### Database Operations

```typescript
// packages/extension/src/lib/recordedScripts.ts

export async function saveScript(script: Omit<RecordedScript, 'id' | 'createdAt' | 'updatedAt'>): Promise<RecordedScript>
export async function listScripts(sortBy?: 'created' | 'name' | 'executed'): Promise<RecordedScript[]>
export async function getScript(id: string): Promise<RecordedScript | undefined>
export async function updateScript(id: string, updates: Partial<RecordedScript>): Promise<void>
export async function deleteScript(id: string): Promise<void>
export async function duplicateScript(id: string, newName: string): Promise<RecordedScript>
export async function addVersion(scriptId: string, code: string, description?: string): Promise<void>
export async function restoreVersion(scriptId: string, versionId: string): Promise<void>
export async function recordExecution(scriptId: string, result: 'success' | 'error', duration: number): Promise<void>
```

**Storage Location:** Browser's built-in IndexedDB (`page-agent-ext`)
**Persistence:** Permanent unless user clears browser data
**Capacity:** Hundreds of MB to GB (plenty for scripts)

## Script Execution

### Execution Modes

**New Tab Mode (Recommended):**
- Creates new tab and switches focus to it
- User can see execution details
- Original tab preserved
- Can execute multiple scripts simultaneously
- Best for: Background execution, batch tasks

**Current Tab Mode:**
- Executes in current tab (overwrites current page)
- User confirmation required
- Best for: Demonstration, debugging

### Execution Mechanism

**Core Idea:** Parse Playwright code and map to PageAgent tools (no real Playwright needed)

```typescript
// packages/extension/src/lib/scriptExecutor.ts

export class ScriptExecutor {
  constructor(private pageAgent: PageAgentCore) {}

  async execute(scriptCode: string, mode: ExecutionMode): Promise<ExecutionResult> {
    // 1. Parse Playwright code to extract operations
    const operations = this.parsePlaywrightCode(scriptCode)

    // 2. Create/focus tab based on mode
    const tabId = mode === ExecutionMode.NewTab
      ? await chrome.tabs.create({ url: operations[0].url })
      : await getCurrentTabId()

    // 3. Execute operations sequentially
    const results = []
    for (const op of operations) {
      try {
        const result = await this.executeOperation(op)
        results.push({ step: op, status: 'success', result })
        emitProgressEvent(results)
      } catch (error) {
        results.push({ step: op, status: 'error', error })
        // Ask user: retry, skip, or stop?
        const action = await promptUserAction(op, error)
        if (action === 'stop') break
      }
    }

    // 4. Record execution result
    const successRate = results.filter(r => r.status === 'success').length / results.length
    await recordExecution(scriptId, successRate === 1 ? 'success' : 'error', duration)

    return { successRate, duration: Date.now() - startTime, results }
  }

  private async executeOperation(op: Operation): Promise<any> {
    switch (op.type) {
      case 'goto':
        return await this.navigateTo(op.url)

      case 'fill':
        const element = await this.findByXPath(op.xpath)
        return await this.pageAgent.inputText(element.index, op.value)

      case 'click':
        const el = await this.findByXPath(op.xpath)
        return await this.pageAgent.clickElement(el.index)

      case 'selectOption':
        const selectEl = await this.findByXPath(op.xpath)
        return await this.pageAgent.selectOption(selectEl.index, op.value)

      case 'waitForTimeout':
        return await this.waitFor(op.duration)

      case 'evaluate':
        return await this.pageAgent.executeJavascript(op.script)
    }
  }

  // Parse Playwright code (simplified regex-based approach)
  private parsePlaywrightCode(code: string): Operation[] {
    const operations: Operation[] = []

    const gotoMatch = code.match(/await page\.goto\('(.+?)'\)/)
    if (gotoMatch) operations.push({ type: 'goto', url: gotoMatch[1] })

    const fillMatches = code.matchAll(/await page\.locator\("(.+?)"\)\.fill\('(.+?)'\)/g)
    for (const m of fillMatches) {
      operations.push({ type: 'fill', xpath: m[1], value: m[2] })
    }

    const clickMatches = code.matchAll(/await page\.locator\("(.+?)"\)\.click\(\)/g)
    for (const m of clickMatches) {
      operations.push({ type: 'click', xpath: m[1] })
    }

    // ... more operation types

    return operations
  }

  // Find element by XPath using PageController
  private async findByXPath(xpath: string): Promise<{ index: number }> {
    const elements = await this.pageAgent.pageController.getElementsByXPath(xpath)
    if (elements.length === 0) {
      throw new Error(`Element not found: ${xpath}`)
    }
    return { index: elements[0].index }
  }
}
```

## UI Design

### 1. Script Library View

```
┌─────────────────────────────────────────────┐
│  Page Agent                             ⚙️  │
├─────────────────────────────────────────────┤
│  [Chat] [Config] [History] [Scripts] 🆕     │
├─────────────────────────────────────────────┤
│                                             │
│  📝 Script Library                          │
│  ┌─────────────────────────────────────┐   │
│  │ 🔴 Start Recording                  │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  Recent Scripts:                            │
│  ┌─────────────────────────────────────┐   │
│  │ 📋 Login Test v2          2h ago    │   │
│  │    goto: example.com/login           │   │
│  │    8 steps  |  ✅ 92% success         │   │
│  │              [▶️ Run] [✏️ Edit] [🗑️] │   │
│  ├─────────────────────────────────────┤   │
│  │ 📋 Form Fill - Registration          │   │
│  │    goto: example.com/signup          │   │
│  │    12 steps | ⚠️ 75% success         │   │
│  │              [▶️ Run] [✏️ Edit] [🗑️] │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  [Show All →]                              │
└─────────────────────────────────────────────┘
```

### 2. Recording View

```
┌─────────────────────────────────────────────┐
│  🔴 Recording...        Stop Recording [⏹️] │
├─────────────────────────────────────────────┤
│  URL: https://example.com/login            │
│                                             │
│  Captured Steps (8):                        │
│  ┌─────────────────────────────────────┐   │
│  │ 1. ⌨️ input[@name='username']        │   │
│  │    fill: 'admin'                    │   │
│  ├─────────────────────────────────────┤   │
│  │ 2. ⌨️ input[@name='password']        │   │
│  │    fill: '*****'                    │   │
│  ├─────────────────────────────────────┤   │
│  │ 3. 👆 button[@type='submit']         │   │
│  │    click()                          │   │
│  ├─────────────────────────────────────┤   │
│  │ 4. ⏳ wait 2s                        │   │
│  ├─────────────────────────────────────┤   │
│  │ 5. 🔄 navigate to /dashboard        │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  [Undo Last] [Generate Script]              │
└─────────────────────────────────────────────┘
```

### 3. Code Editor View

```
┌─────────────────────────────────────────────┐
│  ✏️ Edit: Login Test v2     [Save] [▶️ Run]│
├─────────────────────────────────────────────┤
│  1  import { test } from '@playwright/test';│
│  2                                           │
│  3  test('Login Test', async ({ page }) => {│
│  4    await page.goto('https://...');       │
│  5    await page.locator("//input[@nam...   │
│  6    await page.locator("//input[@typ...   │
│  7    await page.locator("//button[@t...    │
│  8  });                                      │
│                                             │
├─────────────────────────────────────────────┤
│  📝 Notes:                                  │
│  • Test data: admin / password123          │
│  • Requires valid account                  │
│                                             │
│  📜 Version History:                        │
│  • v2 (current) - edited 2h ago             │
│  • v1 - auto-recorded 3h ago                │
└─────────────────────────────────────────────┘
```

### 4. Execution Confirmation Dialog

```
┌──────────────────────────────────────────┐
│  ▶️ Run Script: Login Test v2            │
├──────────────────────────────────────────┤
│  Execution Mode:                         │
│  ◉ New Tab (Recommended)                 │
│  ○ Current Tab                           │
│                                          │
│  ⚠️ Current Tab will overwrite your     │
│     current page. Are you sure?          │
│                                          │
│  [Cancel]  [▶️ Start]                    │
└──────────────────────────────────────────┘
```

## Error Handling

### Recording Stage Errors

| Error | Handling |
|-------|----------|
| No unique ID | Use fallback attributes (aria, data-*) |
| Cannot generate stable XPath | Mark as "unstable" with UI warning |
| Page refresh during recording | Prompt user: "Page refreshed, recording may be incomplete" |
| User mistake | Provide "Undo Last Step" button |
| Recording too long | Prompt at 50 steps: "Consider splitting into smaller scripts" |

### Execution Stage Errors

```typescript
// Element not found
try {
  await executeStep(step)
} catch (error) {
  if (error.message.includes('Element not found')) {
    showErrorMessage({
      step: step.index,
      message: `Element not found: ${step.xpath}`,
      suggestion: "Page structure may have changed. Re-record or edit XPath.",
      actions: ["Retry", "Skip", "Stop"]
    })
  }
}

// Timeout
if (executionTime > 30000) {
  const action = await promptUser("Step timeout. Continue waiting?", ["Continue", "Skip", "Stop"])
}

// Partial failure
showExecutionReport({
  total: 8,
  success: 6,
  failed: 2,
  failedSteps: [3, 7]
})
updateScriptMetadata({ successRate: 0.75 })
```

### Edge Cases

| Scenario | Handling |
|----------|----------|
| Dynamic content loading | Auto-wait for loading state or prompt user to add explicit wait |
| Popups/dialogs | Auto-detect alert/confirm/prompt, record handling logic |
| Cross-origin navigation | Record URL changes, auto-follow during execution |
| iframe operations | Support recording inside iframe (mark with `frameLocator`) |
| Page structure changes | Provide "Re-locate" feature (user clicks new element, updates XPath) |
| Network errors | Suggest "Possible network issue, retry?" |
| Script export | Support `.ts` file download for real Playwright |

### Security & Privacy

```typescript
// Sensitive information
- Password fields: Display as "*****" in UI but store real value (configurable)
- Export warning: "Contains sensitive info, confirm export?"
- Optional encryption for sensitive fields

// Privacy protection
- Don't record clipboard content
- Don't record devtools operations
- User can delete individual scripts or clear all data
```

## Key Components

### New Files to Create

```
packages/extension/src/
├── lib/
│   ├── recordedScripts.ts        # IndexedDB operations for scripts
│   ├── scriptExecutor.ts         # Script execution engine
│   └── xpathGenerator.ts         # Smart XPath generation logic
├── components/
│   ├── ScriptLibrary.tsx         # Script list and management UI
│   ├── RecordPanel.tsx           # Recording interface
│   ├── ScriptEditor.tsx          # Code editor with syntax highlighting
│   └── ExecutionDialog.tsx       # Execution mode confirmation
└── agent/
    └── ScriptRecorder.content.ts # Content script for event capture
```

### Modified Files

```
packages/extension/src/
├── lib/db.ts                     # Add recordedScripts table
├── entrypoints/sidepanel/App.tsx # Add [Scripts] tab
└── entrypoints/content.ts        # Initialize recorder on load
```

## Implementation Phases

### Phase 1: Core Recording (MVP)
- [ ] Event listener in content script
- [ ] Smart XPath generator
- [ ] Basic Playwright code generation
- [ ] Record panel UI with real-time step display
- [ ] Start/Stop recording functionality
- [ ] Save script to IndexedDB

### Phase 2: Script Management
- [ ] Script library UI
- [ ] List, view, delete scripts
- [ ] Script editor with syntax highlighting
- [ ] Version history (save on edit)

### Phase 3: Script Execution
- [ ] Script executor with PageAgent tool mapping
- [ ] New tab vs current tab execution modes
- [ ] Execution progress display
- [ ] Error handling and recovery

### Phase 4: Polish & Advanced Features
- [ ] Export as `.ts` file
- [ ] Batch execution
- [ ] Step-by-step debugging mode
- [ ] "Re-locate element" feature
- [ ] Tags and search functionality

## Success Criteria

- [ ] User can record a multi-step login flow and generate working Playwright code
- [ ] Generated code uses smart XPaths (prioritizing attributes over text)
- [ ] Scripts can be executed successfully in new tab mode
- [ ] Scripts persist across browser sessions
- [ ] Users can edit scripts and see version history
- [ ] Error messages are clear and actionable
- [ ] Exported `.ts` files can run in real Playwright without modification

## Open Questions

1. **Should we support parameters in scripts?** (e.g., variable substitution for login credentials)
   - Decision: Deferred to future iteration

2. **Should we add a "debug mode" that pauses after each step?**
   - Decision: Include in Phase 4

3. **How to handle multi-tab scenarios?** (recording operations across multiple tabs)
   - Decision: Single-tab recording for MVP, multi-tab in future

## Notes

- This feature does NOT require LLM calls during execution (direct tool mapping)
- Storage is fully local (IndexedDB), no server deployment needed
- Execution environment emulates Playwright API but uses PageAgent under the hood
- Users can export scripts for use with real Playwright in CI/CD
- Feature is designed to be incremental: MVP first, then enhance
