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

      // Pattern 3: console directly (aggressive approach)
      const originalLength = content.length;

      // Replace all console.log calls with empty functions
      content = content.replace(/console\.log\(/g, "false&&console.log(");
      content = content.replace(/console\.error\(/g, "false&&console.error(");
      content = content.replace(/console\.warn\(/g, "false&&console.warn(");
      content = content.replace(/console\.info\(/g, "false&&console.info(");
      content = content.replace(/console\.debug\(/g, "false&&console.debug(");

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

// Process both background.js and content.js
const files = [
  path.join(__dirname, "../dist/background.js"),
  path.join(__dirname, "../dist/content.js"),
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
