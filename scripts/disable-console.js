const fs = require("fs");
const path = require("path");

// This script modifies JavaScript files to disable console logging in production
console.log("Disabling console logging for production...");

// Function to disable console logs in a file
function disableConsoleLogs(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    return false;
  }

  try {
    console.log(`Processing ${path.basename(filePath)}...`);

    // Read the content
    const content = fs.readFileSync(filePath, "utf8");

    // Step 1: Check for DEBUG flag (might be in background.js)
    let modifiedContent = content;
    let modified = false;

    // Look for our exact DEBUG = true pattern
    if (modifiedContent.includes("const DEBUG = true")) {
      modifiedContent = modifiedContent.replace(
        "const DEBUG = true",
        "const DEBUG = false"
      );
      console.log(`✅ Set DEBUG flag to false in ${path.basename(filePath)}`);
      modified = true;
    }

    // Step 2: Check for debug:true in config object (might be in minified code)
    if (modifiedContent.includes("debug:true")) {
      modifiedContent = modifiedContent.replace(/debug:true/g, "debug:false");
      console.log(
        `✅ Set debug:true to debug:false in ${path.basename(filePath)}`
      );
      modified = true;
    }

    // Step 3: Inject console disabler at the very top of the file as a failsafe
    const consoleDisabler = `
// PRODUCTION BUILD - Console methods disabled
(function(){var n=function(){};console.log=n;console.error=n;console.warn=n;console.info=n;console.debug=n;})();
`;

    modifiedContent = consoleDisabler + modifiedContent;
    console.log(
      `✅ Injected console disabler at top of ${path.basename(filePath)}`
    );
    modified = true;

    // Save if modified
    if (modified) {
      fs.writeFileSync(filePath, modifiedContent, "utf8");
      console.log(`✅ Saved modified ${path.basename(filePath)}`);
      return true;
    } else {
      console.log(`⚠️ No changes made to ${path.basename(filePath)}`);
      return false;
    }
  } catch (err) {
    console.error(`❌ Error processing ${path.basename(filePath)}:`, err);
    return false;
  }
}

// Files to process
const files = [
  path.join(__dirname, "../dist/background.js"),
  path.join(__dirname, "../dist/content.js"),
];

// Process all files
let allSuccessful = true;
for (const file of files) {
  if (!disableConsoleLogs(file)) {
    allSuccessful = false;
  }
}

if (allSuccessful) {
  console.log(
    "✅ All console logging successfully disabled for production build"
  );
} else {
  console.log("⚠️ There were issues when disabling console logs");
}
