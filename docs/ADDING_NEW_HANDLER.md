# Adding a New Handler

This document outlines the files that need to be updated when adding a new handler to the LoadFast Chrome Extension.

## Required Files to Update

1. `src/core/detection/editorDetector.ts`:

   - Add new handler type to `EditorType` enum
   - Add detection logic in `EditorDetector.detect()` method
   - Include specific selectors and conditions for the new handler

2. `src/core/handlers/index.ts`:

   - Export the new handler class
   - Add handler to the `getHandler()` function switch statement

3. `src/core/handlers/handlerManager.ts`:

   - Register the new handler in `initializeHandlers()`
   - Add appropriate priority level
   - Include any specific URL patterns
   - Add supported formats

4. `src/config/siteConfig.ts`:
   - Add site-specific configuration
   - Include selectors
   - Specify insertion delay and retries
   - Define custom events if needed
   - Configure features (rich text support, focus requirements, etc.)

## Handler Implementation

Create a new handler file in `src/core/handlers/` (e.g., `myNewHandler.ts`):

- Extend `BaseHandler`
- Implement required methods
- Add site-specific logic
- Handle initialization and cleanup
- Manage event listeners
- Implement text insertion logic

## Example Structure

```typescript
// src/core/handlers/myNewHandler.ts
export class MyNewHandler extends BaseHandler {
  private static instance: MyNewHandler | null = null;

  public static getInstance(): MyNewHandler {
    if (!MyNewHandler.instance) {
      MyNewHandler.instance = new MyNewHandler();
    }
    return MyNewHandler.instance;
  }

  public initialize(): boolean {
    // Implementation
  }

  public cleanup(): void {
    // Implementation
  }

  // Additional methods as needed
}
```

## Priority Considerations

When setting handler priority in `handlerManager.ts`:

- Higher numbers = higher priority
- Universal Handler: 100 (highest)
- Site-specific handlers: 10-30
- Framework-specific handlers: 3-5

## Testing Requirements

After adding a new handler:

1. Test initialization
2. Verify editor detection
3. Test text insertion
4. Check line break handling
5. Verify cleanup
6. Test handler priority
7. Cross-platform verification

## Common Issues

- Ensure proper cleanup in the handler's cleanup method
- Handle platform-specific quirks
- Consider cross-browser compatibility
- Manage event listener lifecycle
- Handle focus and blur states appropriately
