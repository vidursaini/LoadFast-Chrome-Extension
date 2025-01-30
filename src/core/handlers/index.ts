export { BaseHandler } from "./baseHandler";
export { GoogleDocsHandler } from "./googleDocsHandler";
export { GoogleSheetsHandler } from "./googleSheetsHandler";
export { RedditHandler } from "./redditHandler";
export { UniversalHandler } from "./universalHandler";
export { LexicalHandler } from "./lexicalHandler";
export { SlateHandler } from "./slateHandler";
export { MonitoringHandler } from "./monitoringHandler";
export { HandlerManager } from "./handlerManager";
export { GmailHandler } from "./gmailHandler";
export { GoogleChatHandler } from "./googleChatHandler";

import { EditorType } from "../detection/editorDetector";
import { BaseHandler } from "./baseHandler";
import { LexicalHandler } from "./lexicalHandler";
import { SlateHandler } from "./slateHandler";
import { MonitoringHandler } from "./monitoringHandler";
import { UniversalHandler } from "./universalHandler";
import { GoogleDocsHandler } from "./googleDocsHandler";
import { GoogleSheetsHandler } from "./googleSheetsHandler";
import { RedditHandler } from "./redditHandler";
import { GmailHandler } from "./gmailHandler";
import { GoogleChatHandler } from "./googleChatHandler";

export function getHandler(type: EditorType): BaseHandler {
  switch (type) {
    case EditorType.Lexical:
      return new LexicalHandler();
    case EditorType.Slate:
      return new SlateHandler();
    case EditorType.GoogleDocs:
      return GoogleDocsHandler.getInstance();
    case EditorType.GoogleSheets:
      return GoogleSheetsHandler.getInstance();
    case EditorType.Reddit:
      return new RedditHandler();
    case EditorType.Universal:
      return new UniversalHandler();
    case EditorType.Gmail:
      return GmailHandler.getInstance();
    case EditorType.GoogleChat:
      return GoogleChatHandler.getInstance();
    default:
      return new MonitoringHandler();
  }
}
