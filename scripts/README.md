# Page Agent 脚本执行器

本地执行从 Page Agent 扩展导出的 Playwright 脚本。

## 📦 安装

```bash
# 安装依赖
npm install --prefix packages/extension
```

## 🚀 使用方法

### 1. 在扩展中录制脚本
- 打开 Page Agent 扩展
- 进入 Scripts 标签
- 点击 "Start Recording"
- 执行你的操作
- 点击 "Stop"
- 在脚本列表中点击 "Export" 导出为 `.spec.ts` 文件

### 2. 运行脚本

```bash
# 基本用法（可以看到浏览器执行过程）
node scripts/run-script.js path/to/script.spec.ts

# 无头模式（后台运行，不打开浏览器窗口）
node scripts/run-script.js path/to/script.spec.ts --headless
```

### 3. 示例

假设你导出了脚本 `my-script.spec.ts`：

```bash
# 在项目根目录执行
node scripts/run-script.js my-script.spec.ts
```

## 📝 脚本格式

执行器会解析扩展导出的 Playwright 脚本：

```typescript
import { test } from '@playwright/test';

test('Recording', async ({ page }) => {
  await page.goto('https://example.com');

  await page.locator("xpath=/html/body/div[1]").click();
  await page.locator("xpath=/html/body/input[1]").fill('test');
  await page.locator("xpath=/html/body/select[1]").selectOption({ label: 'Option 1' });
  await page.waitForTimeout(1000);
});
```

## ⚙️ 功能特性

- ✅ **自动解析** - 提取 URL 和所有操作
- ✅ **智能执行** - 自动等待页面加载
- ✅ **错误处理** - 清晰的错误提示
- ✅ **可视化** - 可以看到浏览器执行过程（非 headless 模式）
- ✅ **慢速模式** - 每步间隔 100ms，更易观察
- ✅ **失败保留** - 失败时保持浏览器打开，方便调试

## 🛠️ 高级用法

### 调试模式

```bash
# 脚本失败时会保持浏览器打开
node scripts/run-script.js my-script.spec.ts
```

### 批量执行

创建批量执行脚本：

```javascript
// batch-run.js
const { execSync } = require('child_process');

const scripts = [
	'script1.spec.ts',
	'script2.spec.ts',
	'script3.spec.ts',
];

for (const script of scripts) {
	console.log(`\n🚀 Running ${script}...`);
	try {
		execSync(`node scripts/run-script.js "${script}" --headless`, {
			stdio: 'inherit',
		});
		console.log(`✅ ${script} completed`);
	} catch (error) {
		console.error(`❌ ${script} failed`);
	}
}
```

### 修改执行速度

编辑 `scripts/run-script.js`：

```javascript
const browser = await chromium.launch({
	headless,
	slowMo: 100, // 修改这个值（毫秒）
});
```

## 📚 相关文档

- [Playwright 文档](https://playwright.dev/)
- [Page Agent 扩展使用指南](../../packages/extension/README.md)

## 🐛 常见问题

### Q: 为什么需要这个执行器？
A: Chrome 扩展的 API 限制导致无法直接在扩展中执行脚本，本地执行更可靠。

### Q: 可以在 CI/CD 中使用吗？
A: 可以，使用 `--headless` 模式即可。

### Q: 脚本执行失败怎么办？
A: 移除 `--headless` 参数重新运行，可以看到执行过程，失败时会保持浏览器打开。

### Q: 支持录制并立即执行吗？
A: 目前不支持，需要先导出再执行。这是为了保持扩展简洁可靠。

## 📄 License

MIT
