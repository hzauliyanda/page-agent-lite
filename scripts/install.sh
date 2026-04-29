#!/bin/bash

echo "🚀 Installing Page Agent Script Runner..."
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install it first:"
    echo "   https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js version: $(node --version)"
echo ""

# Install Playwright
echo "📦 Installing Playwright..."
npm install playwright

echo ""
echo "✅ Installation complete!"
echo ""
echo "🎯 Usage:"
echo "   node scripts/run-script.js <script-path>"
echo ""
echo "   Example:"
echo "   node scripts/run-script.js my-script.spec.ts"
echo "   node scripts/run-script.js my-script.spec.ts --headless"
