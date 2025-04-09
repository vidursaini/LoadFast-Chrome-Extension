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

    // Step 3: Inject more robust console disabler that overwrites prototypes
    // This is more aggressive and will affect all modules that use console
    const consoleDisabler = `
// PRODUCTION BUILD - Console methods disabled
(function(){
  // Keep original references in case we need them for errors
  var _origConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
    debug: console.debug
  };
  
  // This approach overwrites the methods themselves
  console.log = function(){};
  console.error = function(){};
  console.warn = function(){};
  console.info = function(){};
  console.debug = function(){};
  
  // Also disable console.log.apply pattern
  var methods = ['log', 'error', 'warn', 'info', 'debug'];
  methods.forEach(function(method) {
    // Save original
    var original = console[method];
    // Replace with noop that returns original for method properties
    console[method] = Object.assign(function(){}, original);
  });
})();
`;

    modifiedContent = consoleDisabler + modifiedContent;
    console.log(
      `✅ Injected enhanced console disabler at top of ${path.basename(
        filePath
      )}`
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

// WXT output directories
const files = [
  path.join(__dirname, "../.output/chrome-mv3/background.js"),
  path.join(__dirname, "../.output/chrome-mv3/content-scripts/content.js"),
  // Look for any chunks that might contain code
  ...(fs.existsSync(path.join(__dirname, "../.output/chrome-mv3/chunks"))
    ? fs
        .readdirSync(path.join(__dirname, "../.output/chrome-mv3/chunks"))
        .filter((file) => file.endsWith(".js"))
        .map((file) =>
          path.join(__dirname, "../.output/chrome-mv3/chunks", file)
        )
    : []),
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
