# Quick Reference: New Features (Tasks 15-17)

## Export Functionality (Task 15)

### How to Use
1. Open Script Library
2. Find the script you want to export
3. Click the **Download** button (between Edit and Duplicate)
4. File automatically downloads as `{script-name}.ts`

### What You Get
- Standalone TypeScript file
- Ready for Playwright projects
- Includes all recorded actions
- Proper error handling built-in

### File Location
- Downloads folder (default browser location)
- Filename: sanitized script name (e.g., "Login Test" → "login_test.ts")

---

## Error Handling (Task 16)

### When It Appears
- Automatically shows when script execution fails
- Displays during playback if a step encounters an error
- Modal dialog prevents accidental dismissal

### What You See
- **Failed Step Info**: Action type, XPath, value, options
- **Error Details**: Error name, message, stack trace (expandable)
- **Help Text**: Explains each recovery option

### Your Options

#### 1. Retry
- **When to use**: Element might be temporarily unavailable
- **What happens**: Attempts the failed step again
- **Use case**: Network delays, slow-loading elements

#### 2. Skip Step
- **When to use**: Step isn't critical for your test
- **What happens**: Continues with next step
- **Use case**: Optional actions, non-critical validations

#### 3. Stop
- **When to use**: Error can't be recovered
- **What happens**: Stops execution, saves partial results
- **Use case**: Major failures, need to fix script first

### Integration Example
```typescript
import { ErrorDialog } from '@/components/ErrorDialog'

<ErrorDialog
  open={errorDialog.open}
  error={errorDialog.error}
  onRetry={handleRetry}
  onSkip={handleSkip}
  onStop={handleStop}
/>
```

---

## Testing Guide (Task 17)

### Document Location
- `TESTING.md` in project root
- 529 lines of comprehensive testing instructions

### Quick Test Checklist

#### Smoke Tests (5 minutes)
- [ ] Record a simple script
- [ ] Play it back
- [ ] Export it to .ts file
- [ ] Verify the downloaded file

#### Core Features (15 minutes)
- [ ] Test error handling (break a script intentionally)
- [ ] Edit a script
- [ ] Duplicate a script
- [ ] Delete a script
- [ ] Sort scripts by different criteria

#### Full Testing (1-2 hours)
- Follow all 10 test categories in TESTING.md
- Document any issues found
- Report bugs with the provided template

### Test Categories
1. Basic Recording Flow
2. Script Playback
3. Error Handling
4. Script Editing
5. Export Functionality
6. Script Management
7. UI/UX Validation
8. Edge Cases and Stress Testing
9. Data Persistence
10. Browser Compatibility

---

## Common Use Cases

### Export for Playwright Projects
1. Record test in Page Agent Lite
2. Export to .ts file
3. Copy to your Playwright tests folder
4. Import and use in test suite

### Debugging Failed Scripts
1. Run script and wait for error
2. Read error details in ErrorDialog
3. Check XPath in the dialog
4. Choose Retry, Skip, or Stop
5. Edit script if needed
6. Run again

### Creating Test Suite
1. Record multiple test scenarios
2. Export each as .ts file
3. Organize in test directory
4. Integrate with CI/CD

---

## Troubleshooting

### Export Not Working
- Check browser permissions
- Verify script has code
- Check console for errors
- Try refreshing extension

### Error Dialog Not Showing
- Check console for errors
- Verify ErrorDialog is imported
- Check execution error handling
- Ensure dialog state is set correctly

### Testing Issues
- Clear browser cache
- Reload extension
- Check browser console
- Review TESTING.md for specific test steps

---

## File Reference

### Components
- `ScriptLibrary.tsx` - Library with export button
- `ErrorDialog.tsx` - Error handling modal
- `ui/dialog.tsx` - Reusable dialog components

### Documentation
- `TESTING.md` - Complete testing guide
- `IMPLEMENTATION_SUMMARY.md` - Implementation details
- `QUICK_REFERENCE.md` - This file

---

## Quick Commands

### Build Extension
```bash
npm run build
```

### Development Mode
```bash
npm run dev
```

### Reload Extension
1. Go to `chrome://extensions`
2. Click reload button for Page Agent Lite
3. Test changes

---

## Support

### Issues Found?
- Check TESTING.md for known issues
- Review console errors
- Report with bug template from TESTING.md

### Need Help?
- Review IMPLEMENTATION_SUMMARY.md for technical details
- Check TESTING.md for usage examples
- Review component source code

---

## Status

✅ **All features implemented**
✅ **Build passing**
✅ **Documentation complete**
✅ **Ready for use**

Last Updated: April 28, 2026
