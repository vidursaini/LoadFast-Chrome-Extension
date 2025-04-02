const fs = require("fs");
const path = require("path");

// This script checks if our build has console logging disabled
console.log("Verifying production build...");

function checkFile(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    return false;
  }

  try {
    console.log(`Checking ${path.basename(filePath)}...`);

    // Read the content
    const content = fs.readFileSync(filePath, "utf8");

    // Look for evidence that console logging is disabled
    const hasConsoleDisabler = content.includes("Console methods disabled");
    const hasDebugFalse =
      content.includes("DEBUG = false") ||
      content.includes("DEBUG=false") ||
      content.includes("DEBUG=!1");
    const hasDebugConfigFalse =
      content.includes("debug:false") && !content.includes("debug:true");

    console.log(`✓ Has console disabler: ${hasConsoleDisabler}`);
    console.log(`✓ Has DEBUG = false: ${hasDebugFalse}`);
    console.log(`✓ Has debug:false in config: ${hasDebugConfigFalse}`);

    return hasConsoleDisabler || hasDebugFalse || hasDebugConfigFalse;
  } catch (err) {
    console.error(`❌ Error checking ${path.basename(filePath)}:`, err);
    return false;
  }
}

// Files to check
const files = [
  path.join(__dirname, "../dist/background.js"),
  path.join(__dirname, "../dist/content.js"),
];

// Check all files
let allValid = true;
for (const file of files) {
  const isValid = checkFile(file);
  console.log(
    `${isValid ? "✅" : "❌"} ${path.basename(file)} console logging is ${
      isValid ? "disabled" : "ENABLED"
    }`
  );

  if (!isValid) allValid = false;
}

if (allValid) {
  console.log("✅ Production build verified: Console logging is disabled");
} else {
  console.log(
    "❌ WARNING: Console logging might still be enabled in production build!"
  );
  process.exit(1);
}
