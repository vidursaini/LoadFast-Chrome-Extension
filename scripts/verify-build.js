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

    // Check for our enhanced disabler signatures
    const hasEnhancedDisabler =
      content.includes("_origConsole") && content.includes("methods.forEach");

    console.log(`✓ Has console disabler: ${hasConsoleDisabler}`);
    console.log(`✓ Has enhanced disabler: ${hasEnhancedDisabler}`);
    console.log(`✓ Has DEBUG = false: ${hasDebugFalse}`);
    console.log(`✓ Has debug:false in config: ${hasDebugConfigFalse}`);

    return (
      hasConsoleDisabler ||
      hasDebugFalse ||
      hasDebugConfigFalse ||
      hasEnhancedDisabler
    );
  } catch (err) {
    console.error(`❌ Error checking ${path.basename(filePath)}:`, err);
    return false;
  }
}

// WXT output files to check
const files = [
  path.join(__dirname, "../.output/chrome-mv3/background.js"),
  path.join(__dirname, "../.output/chrome-mv3/content-scripts/content.js"),
  // Check chunks that might contain console logs
  ...(fs.existsSync(path.join(__dirname, "../.output/chrome-mv3/chunks"))
    ? fs
        .readdirSync(path.join(__dirname, "../.output/chrome-mv3/chunks"))
        .filter((file) => file.endsWith(".js"))
        .map((file) =>
          path.join(__dirname, "../.output/chrome-mv3/chunks", file)
        )
    : []),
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
