export * from "./baseHandler";
export * from "./lexicalHandler";
export * from "./draftHandler";
export * from "./prosemirrorHandler";
export * from "./slateHandler";
export * from "./tiptapHandler";
export * from "./quillHandler";
export * from "./monitoringHandler";
export * from "./universalHandler";
export * from "./googleDocsHandler";
export * from "./redditHandler";

import { EditorType } from "../detection/editorDetector";
import { BaseHandler } from "./baseHandler";
import { LexicalHandler } from "./lexicalHandler";
import { DraftHandler } from "./draftHandler";
import { ProseMirrorHandler } from "./prosemirrorHandler";
import { SlateHandler } from "./slateHandler";
import { TipTapHandler } from "./tiptapHandler";
import { QuillHandler } from "./quillHandler";
import { MonitoringHandler } from "./monitoringHandler";
import { UniversalHandler } from "./universalHandler";
import { GoogleDocsHandler } from "./googleDocsHandler";
import { RedditHandler } from "./redditHandler";

export function createHandler(type: EditorType): BaseHandler {
  switch (type) {
    case EditorType.Lexical:
      return new LexicalHandler();
    case EditorType.DraftJs:
      return new DraftHandler();
    case EditorType.ProseMirror:
      return new ProseMirrorHandler();
    case EditorType.Slate:
      return new SlateHandler();
    case EditorType.TipTap:
      return new TipTapHandler();
    case EditorType.Quill:
      return new QuillHandler();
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
