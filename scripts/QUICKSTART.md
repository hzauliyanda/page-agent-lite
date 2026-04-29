# 🎯 快速开始

## 1️⃣ 安装（仅需一次）

### macOS / Linux
```bash
cd scripts
./install.sh
```

### Windows
```bash
cd scripts
install.bat
```

## 2️⃣ 录制脚本

1. 打开 Page Agent 扩展
2. 点击 Scripts 标签
3. 点击 "Start Recording"
4. 执行你的操作
5. 点击 "Stop"
6. 在脚本列表中点击 "Export" 图标
7. 保存为 `my-script.spec.ts`

## 3️⃣ 执行脚本

```bash
# 看到浏览器执行过程
node scripts/run-script.js my-script.spec.ts

# 后台执行（无窗口）
node scripts/run-script.js my-script.spec.ts --headless
```

## ✅ 完成！

你将看到：
- 📜 脚本解析信息
- 🚀 浏览器启动
- 🎯 URL 导航
- 📋 操作执行（点击、输入等）
- ✅ 成功提示

## 🧪 测试示例

```bash
# 测试执行器是否正常工作
node scripts/run-script.js scripts/example.spec.ts
```

## ❓ 遇到问题？

查看完整文档：[README.md](./README.md)
