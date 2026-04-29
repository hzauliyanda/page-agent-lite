#!/bin/bash

echo "🧪 Testing Page Agent Script Runner..."
echo ""

# Check if Playwright is installed
if [ ! -d "node_modules/playwright" ]; then
    echo "❌ Playwright not found. Installing..."
    npm install playwright
fi

echo "✅ Running example script..."
echo ""

node scripts/run-script.js scripts/example.spec.ts

echo ""
echo "✅ Test complete!"
echo ""
echo "📝 Next steps:"
echo "   1. Record a script in the extension"
echo "   2. Export it as .spec.ts file"
echo "   3. Run: node scripts/run-script.js your-script.spec.ts"
