# Page Agent Lite - Testing Guide

This document provides a comprehensive manual testing checklist for the Page Agent Lite extension. Follow these tests to verify all functionality works correctly.

## Prerequisites

1. **Extension Installation**
   - Load the extension in Chrome/Edge in developer mode
   - Verify the extension icon appears in the browser toolbar
   - Check that the popup opens when clicking the extension icon

2. **Test Environment Setup**
   - Use a test website that allows automation (e.g., https://example.com, http://todomvc.com, or a local test site)
   - Ensure you have a stable internet connection
   - Clear browser cache and cookies before starting tests

3. **Permissions Check**
   - Verify the extension has necessary permissions
   - Check that storage and scripting permissions are granted

---

## Test 1: Basic Recording Flow

### Objective
Verify that user actions can be recorded and saved as a script.

### Steps

1. **Open the Extension**
   - Click the extension icon
   - Verify the popup opens without errors
   - Check that the "Record" button is visible

2. **Start Recording**
   - Click the "Record" button
   - Verify the button changes to "Stop Recording"
   - Check that a new tab opens or the current tab is ready for recording
   - Verify a recording indicator or status message appears

3. **Perform Actions** (perform in the following order):
   - **Navigate**: Go to a URL (e.g., https://example.com)
   - **Click**: Click on a link or button
   - **Fill**: Type text into an input field (e.g., search box)
   - **Scroll**: Scroll down the page
   - **Wait**: Pause for a moment to verify timing capture

4. **Stop Recording**
   - Return to the extension popup
   - Click "Stop Recording"
   - Verify a success message appears
   - Check that the recorded script appears in the Script Library

5. **Verify Script Details**
   - Check that the script has a default name (e.g., "Untitled Script")
   - Verify the script shows the correct number of steps
   - Check that the start URL is captured correctly

### Expected Results
- All actions are recorded accurately
- Script appears in the library immediately after stopping recording
- Script metadata (steps count, duration) is correct
- No errors in the browser console

---

## Test 2: Script Playback

### Objective
Verify that recorded scripts can be executed successfully.

### Steps

1. **Select a Script**
   - Open the Script Library tab
   - Choose a previously recorded script
   - Verify the script details are displayed correctly

2. **Start Playback**
   - Click the "Play" button next to the script
   - Verify an execution dialog appears
   - Check that the dialog shows progress information

3. **Monitor Execution**
   - Watch as each step is executed
   - Verify the current step is highlighted
   - Check that progress updates in real-time
   - Verify the browser performs the recorded actions

4. **Completion**
   - Wait for all steps to complete
   - Verify a success message appears
   - Check that the script's success rate is updated
   - Verify the execution count increases

5. **Test Multiple Runs**
   - Run the same script 2-3 times
   - Verify consistent behavior across runs
   - Check that the execution count updates correctly

### Expected Results
- Script executes all steps in the correct order
- Each action is performed accurately
- Browser navigates to the correct URL
- Elements are clicked and filled correctly
- Execution completes without errors
- Success rate is 100% for simple scripts
- Execution count increments correctly

---

## Test 3: Error Handling

### Objective
Verify that the extension handles errors gracefully and provides recovery options.

### Steps

1. **Create a Failure Scenario**
   - Record a script that interacts with a dynamic element
   - Or modify a script to use an invalid XPath

2. **Trigger an Error**
   - Run the script in a context where it will fail
   - For example:
     - Navigate to a different page before running
     - Use a script recorded on one site but run on another
     - Delete an element that the script expects to find

3. **Verify Error Dialog**
   - Check that the Error Dialog appears automatically
   - Verify the dialog shows:
     - The failed step number (e.g., "Step 3 of 5")
     - The action type (e.g., "click", "fill")
     - The XPath that failed
     - The error message and details
     - Stack trace (when available)

4. **Test Recovery Options**

   **Option A: Retry**
   - Click the "Retry" button
   - Verify the step is attempted again
   - If the element is now available, execution should continue

   **Option B: Skip**
   - Click the "Skip Step" button
   - Verify the current step is skipped
   - Check that execution continues with the next step
   - Verify partial results are recorded

   **Option C: Stop**
   - Click the "Stop" button
   - Verify execution stops immediately
   - Check that partial results are saved
   - Verify the script library shows the partial execution

### Expected Results
- Error dialog appears immediately on failure
- Error information is clear and actionable
- XPath is displayed in full for debugging
- All three recovery options work correctly
- Partial executions are tracked properly
- Success rate reflects failed executions

---

## Test 4: Script Editing

### Objective
Verify that scripts can be edited and modifications work correctly.

### Steps

1. **Open Script Editor**
   - Select a script from the library
   - Click the "Edit" button
   - Verify the Script Editor opens

2. **Edit Script Name**
   - Change the script name (e.g., "Login Test")
   - Add a description (e.g., "Tests login functionality")
   - Save the changes
   - Verify the updates appear in the library

3. **Edit Script Code**
   - Modify the TypeScript code
   - Make a simple change (e.g., add a log statement)
   - Or change a selector
   - Save the changes

4. **Run Edited Script**
   - Execute the modified script
   - Verify the changes take effect
   - Check that the script runs successfully

5. **Test Version History** (if implemented)
   - Make multiple edits to a script
   - Check if version history is maintained
   - Verify you can revert to previous versions

### Expected Results
- Script editor opens without errors
- All fields are editable (name, description, code)
- Changes are saved correctly
- Modified scripts execute with new behavior
- Library updates reflect changes immediately

---

## Test 5: Export Functionality

### Objective
Verify that scripts can be exported as standalone TypeScript files.

### Steps

1. **Export a Script**
   - Select a script from the library
   - Click the "Download" (export) button
   - Verify a file download starts immediately

2. **Verify Downloaded File**
   - Check the Downloads folder
   - Verify the file has a `.ts` extension
   - Verify the filename matches the script name (sanitized)

3. **Inspect File Contents**
   - Open the downloaded `.ts` file in a text editor
   - Verify it contains valid TypeScript code
   - Check that it includes:
     - Proper imports
     - Playwright setup code
     - All recorded steps
     - Proper error handling
     - Cleanup code

4. **Test Exported Script** (optional, advanced)
   - Create a new Playwright project
   - Copy the exported script to the project
   - Install dependencies (`npm install playwright`)
   - Run the script with Playwright
   - Verify it executes the same actions

### Expected Results
- Export button triggers download immediately
- File is named appropriately (e.g., `login_test.ts`)
- File contains valid, runnable TypeScript code
- Code follows Playwright best practices
- Exported script can be used in real projects

---

## Test 6: Script Management

### Objective
Verify that scripts can be organized and managed effectively.

### Steps

1. **Create Multiple Scripts**
   - Record 3-5 different scripts
   - Give them descriptive names
   - Verify all appear in the library

2. **Test Sorting**
   - Click "Created" sort button
   - Verify scripts sort by creation date
   - Click "Name" sort button
   - Verify scripts sort alphabetically
   - Click "Last Run" sort button
   - Verify scripts sort by execution time

3. **Duplicate a Script**
   - Select a script and click "Duplicate"
   - Enter a new name when prompted
   - Verify the duplicate appears in the library
   - Verify the duplicate has independent metadata

4. **Delete a Script**
   - Select a script and click "Delete"
   - Confirm the deletion when prompted
   - Verify the script is removed from the library
   - Verify it cannot be recovered

5. **Test Script Metadata**
   - Run scripts multiple times
   - Verify execution count increases
   - Verify success rate is accurate
   - Verify "last run" timestamp updates
   - Check that estimated duration is displayed

### Expected Results
- All sorting options work correctly
- Duplicated scripts are independent copies
- Deleted scripts are permanently removed
- Metadata is accurate and up-to-date
- Library remains organized and responsive

---

## Test 7: UI/UX Validation

### Objective
Verify the user interface is intuitive and polished.

### Steps

1. **Check Visual Design**
   - Verify consistent spacing and alignment
   - Check that buttons have appropriate icons
   - Verify color scheme is consistent
   - Check that text is readable

2. **Test Responsive Layout**
   - Resize the popup window
   - Verify content adapts to different sizes
   - Check that no horizontal scrolling appears
   - Verify buttons remain accessible

3. **Test Hover States**
   - Hover over buttons
   - Verify tooltips appear for icon-only buttons
   - Check that hover states provide visual feedback

4. **Test Loading States**
   - Observe loading indicators during script operations
   - Verify feedback appears during long operations
   - Check that the UI doesn't freeze

5. **Test Empty States**
   - Check the "No Scripts" message when library is empty
   - Verify helpful instructions are displayed
   - Check that empty states guide users to next steps

### Expected Results
- UI is visually appealing and consistent
- All interactions feel responsive
- Help text and tooltips are clear
- Loading states provide good feedback
- Empty states are helpful and actionable

---

## Test 8: Edge Cases and Stress Testing

### Objective
Verify the extension handles unusual situations gracefully.

### Steps

1. **Test Empty Recording**
   - Start recording
   - Stop immediately without performing any actions
   - Verify graceful handling (no script created or error message)

2. **Test Very Long Script**
   - Record a script with 50+ actions
   - Verify the extension doesn't slow down
   - Check that the script can be saved and executed

3. **Test Rapid Actions**
   - Perform actions very quickly during recording
   - Verify all actions are captured
   - Check that timing is preserved

4. **Test Cross-Site Navigation**
   - Record actions that navigate to different domains
   - Verify all domains are captured correctly
   - Check that playback works across domains

5. **Test Browser State Changes**
   - Start recording, then open a new tab
   - Verify the extension handles this gracefully
   - Check that recording continues in the correct tab

6. **Test Concurrent Operations**
   - Try to edit a script while it's executing
   - Verify appropriate UI feedback (e.g., disable edit button)
   - Check that operations don't conflict

### Expected Results
- Extension handles edge cases gracefully
- No crashes or freezes
- Appropriate error messages for invalid operations
- UI remains responsive under stress

---

## Test 9: Data Persistence

### Objective
Verify that scripts and settings are saved correctly.

### Steps

1. **Save a Script**
   - Record and save a script
   - Note the script name and content

2. **Reload Extension**
   - Remove and reload the extension
   - Or restart the browser

3. **Verify Persistence**
   - Open the extension again
   - Check that all scripts are still present
   - Verify script content is unchanged
   - Check that metadata (execution count, etc.) is preserved

4. **Test Storage Limits** (if applicable)
   - Create many scripts with complex content
   - Verify all are saved correctly
   - Check for any storage quota warnings

### Expected Results
- All scripts persist across browser sessions
- Script content remains accurate
- Metadata is preserved
- No data loss occurs

---

## Test 10: Browser Compatibility

### Objective
Verify the extension works across different browsers.

### Steps

1. **Test in Chrome**
   - Complete all above tests in Chrome
   - Note any browser-specific issues

2. **Test in Edge** (if applicable)
   - Load the extension in Edge
   - Repeat critical tests (recording, playback, editing)
   - Verify feature parity with Chrome

3. **Test in Different Versions**
   - Test in the latest stable browser version
   - Test in a beta version if available
   - Check for any version-specific issues

### Expected Results
- Extension works identically across browsers
- No browser-specific bugs
- Feature parity is maintained

---

## Automated Testing Notes

While this guide focuses on manual testing, the following automated tests should be implemented:

1. **Unit Tests**
   - Test script generation logic
   - Test XPath generation
   - Test TypeScript code generation

2. **Integration Tests**
   - Test end-to-end recording and playback
   - Test error handling scenarios
   - Test data persistence

3. **E2E Tests**
   - Use Playwright to test the extension itself
   - Test critical user flows
   - Test across different browsers

---

## Bug Reporting Template

When you find a bug, report it with this information:

**Title**: [Brief description]

**Steps to Reproduce**:
1.
2.
3.

**Expected Behavior**:
[What should happen]

**Actual Behavior**:
[What actually happened]

**Environment**:
- Browser: [Chrome/Edge + version]
- OS: [Windows/Mac/Linux]
- Extension Version: [version number]

**Screenshots**:
[Attach if applicable]

**Console Errors**:
[Paste any error messages from the browser console]

---

## Test Results Summary

Use this checklist to track your testing progress:

- [ ] Test 1: Basic Recording Flow
- [ ] Test 2: Script Playback
- [ ] Test 3: Error Handling
- [ ] Test 4: Script Editing
- [ ] Test 5: Export Functionality
- [ ] Test 6: Script Management
- [ ] Test 7: UI/UX Validation
- [ ] Test 8: Edge Cases and Stress Testing
- [ ] Test 9: Data Persistence
- [ ] Test 10: Browser Compatibility

**Overall Status**: [PASS/FAIL]

**Notes**:
[Add any observations, issues found, or suggestions for improvement]

---

## Conclusion

This testing guide covers all major functionality of the Page Agent Lite extension. Complete these tests before releasing a new version to ensure quality and reliability.

For questions or issues, refer to the project documentation or contact the development team.
