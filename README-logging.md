# LoadFast Chrome Extension Logging System

This documentation explains how the console logging system works in the LoadFast Chrome Extension.

## Overview

The extension includes a simple but effective way to:

1. Keep all console logs visible during development
2. Hide all console logs in production builds
3. Maintain full functionality of the extension

## How It Works

The logging system uses two different approaches:

1. **For background.js**: Uses a `DEBUG` constant at the top of the file with helper functions
2. **For TypeScript files**: Uses the `config.debug` flag from config.ts

Both approaches avoid overriding the standard console methods, which preserves all extension functionality.

## Usage

### Building for Development

When building for development, all logs will be visible:

```bash
npm run build
```

### Building for Production

When building for production, logs will be hidden:

```bash
npm run build-prod
```

This runs a script that sets the `DEBUG` flag to `false` in background.js and sets the NODE_ENV to "production" for TypeScript files.

## How to Enable Logs for Your Own Testing

If you need to see logs while testing the production build, you can:

1. For background.js, manually edit the `DEBUG` constant at the top of the file:

   ```javascript
   const DEBUG = true; // Change to true to see logs
   ```

2. For TypeScript files, temporarily modify config.ts:
   ```typescript
   export const isDebug = true; // Set to true to see logs
   ```

## Adding New Console Logs

### In background.js

Use the provided helper functions to log messages:

```javascript
debugLog("This is a log message");
debugError("This is an error message");
```

### In TypeScript Files

Use standard console methods - they will respect the debug flag:

```typescript
console.log("[LoadFast] Something happened");
console.error("[LoadFast] An error occurred", error);
```

## Troubleshooting

If you experience any issues with the extension functionality:

1. Make sure the `DEBUG` constant in background.js is set correctly
2. Check that the production build script isn't modifying any critical code
3. Revert to the development build and test again
