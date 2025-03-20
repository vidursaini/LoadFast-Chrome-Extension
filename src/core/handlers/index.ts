export { BaseHandler } from "./baseHandler";
export { GoogleDocsHandler } from "./googleDocsHandler";
export { GoogleSheetsHandler } from "./googleSheetsHandler";
export { RedditHandler } from "./redditHandler";
export { UniversalHandler } from "./universalHandler";
export { LexicalHandler } from "./lexicalHandler";
export { XHandler } from "./xHandler";
export { MonitoringHandler } from "./monitoringHandler";
export { HandlerManager } from "./handlerManager";
export { GmailHandler } from "./gmailHandler";
export { GoogleChatHandler } from "./googleChatHandler";
export { DiscordHandler } from "./discordHandler";
export { WhatsAppHandler } from "./whatsappHandler";

import { EditorType } from "../detection/editorDetector";
import { BaseHandler } from "./baseHandler";
import { LexicalHandler } from "./lexicalHandler";
import { XHandler } from "./xHandler";
import { MonitoringHandler } from "./monitoringHandler";
import { UniversalHandler } from "./universalHandler";
import { GoogleDocsHandler } from "./googleDocsHandler";
import { GoogleSheetsHandler } from "./googleSheetsHandler";
import { RedditHandler } from "./redditHandler";
import { GmailHandler } from "./gmailHandler";
import { GoogleChatHandler } from "./googleChatHandler";
import { DiscordHandler } from "./discordHandler";
import { WhatsAppHandler } from "./whatsappHandler";

export function getHandler(type: EditorType): BaseHandler {
  switch (type) {
    case EditorType.Lexical:
      return new LexicalHandler();
    case EditorType.X:
      return new XHandler();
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
    case EditorType.Discord:
      return DiscordHandler.getInstance();
    case EditorType.WhatsApp:
      return WhatsAppHandler.getInstance();
    default:
      return new MonitoringHandler();
  }
}
