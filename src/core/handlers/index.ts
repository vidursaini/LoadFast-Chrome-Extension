export * from "./baseHandler";
export * from "./lexicalHandler";
export * from "./slateHandler";
export * from "./monitoringHandler";
export * from "./universalHandler";
export * from "./googleDocsHandler";
export * from "./redditHandler";

import { EditorType } from "../detection/editorDetector";
import { BaseHandler } from "./baseHandler";
import { LexicalHandler } from "./lexicalHandler";
import { SlateHandler } from "./slateHandler";
import { MonitoringHandler } from "./monitoringHandler";
import { UniversalHandler } from "./universalHandler";
import { GoogleDocsHandler } from "./googleDocsHandler";
import { RedditHandler } from "./redditHandler";

export function createHandler(type: EditorType): BaseHandler {
  switch (type) {
    case EditorType.Lexical:
      return new LexicalHandler();
    case EditorType.Slate:
      return new SlateHandler();
    case EditorType.GoogleDocs:
      return GoogleDocsHandler.getInstance();
    case EditorType.Reddit:
      return new RedditHandler();
    case EditorType.Universal:
      return new UniversalHandler();
    default:
      return new MonitoringHandler();
  }
}
