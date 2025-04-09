const fs = require("fs");
const path = require("path");

// This script ensures logs are disabled in production builds
console.log("Preparing production build...");

// Function to process a file and inject debug flags
function processFile(filePath) {
  if (fs.existsSync(filePath)) {
    try {
      console.log(`Processing ${filePath}...`);

      // Read the content
      let content = fs.readFileSync(filePath, "utf8");
      let modified = false;

      // Try different potential debug flag patterns in minified code

      // Pattern 1: debug:true in config object (most likely)
      if (content.includes("debug:true")) {
        content = content.replace(/debug:true/g, "debug:false");
        modified = true;
        console.log(
          `✅ Replaced debug:true with debug:false in ${path.basename(
            filePath
          )}`
        );
      }

      // Pattern 2: DEBUG constant in background.js
      if (
        content.includes("const DEBUG=true") ||
        content.includes("const DEBUG=!0")
      ) {
        content = content.replace(/const DEBUG=true/g, "const DEBUG=false");
        content = content.replace(/const DEBUG=!0/g, "const DEBUG=!1");
        modified = true;
        console.log(
          `✅ Replaced DEBUG constant with false in ${path.basename(filePath)}`
        );
      }

      // Pattern 3: Remove console calls more aggressively
      const originalLength = content.length;

      // More robust approach to disable console calls
      // This matches both console.log('x') and console['log']('x') patterns
      content = content.replace(
        /console\.(log|error|warn|info|debug)\(/g,
        "false&&console.$1("
      );
      content = content.replace(
        /console\[(['"])(?:log|error|warn|info|debug)\1\]\(/g,
        "false&&console['log']("
      );

      // Also handle calls to console directly
      content = content.replace(
        /console\[(['"])(?:log|error|warn|info|debug)\1\][\s\n]*=[\s\n]*function/g,
        "false&&console['log']=function"
      );

      if (content.length !== originalLength) {
        modified = true;
        console.log(
          `✅ Disabled console logging calls in ${path.basename(filePath)}`
        );
      }

      // Save the modified file
      if (modified) {
        fs.writeFileSync(filePath, content, "utf8");
        console.log(`✅ Saved modified ${path.basename(filePath)}`);
        return true;
      } else {
        console.log(`⚠️ No debug flags found in ${path.basename(filePath)}`);
        return false;
      }
    } catch (err) {
      console.error(`❌ Error processing ${path.basename(filePath)}:`, err);
      return false;
    }
  } else {
    console.error(`❌ File not found: ${filePath}`);
    return false;
  }
}

// WXT output files
const files = [
  path.join(__dirname, "../.output/chrome-mv3/background.js"),
  path.join(__dirname, "../.output/chrome-mv3/content-scripts/content.js"),
  // Process chunks that might contain code
  ...(fs.existsSync(path.join(__dirname, "../.output/chrome-mv3/chunks"))
    ? fs
        .readdirSync(path.join(__dirname, "../.output/chrome-mv3/chunks"))
        .filter((file) => file.endsWith(".js"))
        .map((file) =>
          path.join(__dirname, "../.output/chrome-mv3/chunks", file)
        )
    : []),
];

let success = true;

// Process all files
for (const file of files) {
  if (!processFile(file)) {
    success = false;
  }
}

if (success) {
  console.log(
    "✅ Production build preparation complete - Debug flags disabled"
  );
} else {
  console.log("⚠️ Production build preparation completed with warnings");
}
