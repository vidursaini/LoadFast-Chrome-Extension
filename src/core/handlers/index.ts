export * from "./baseHandler";
export * from "./lexicalHandler";
export * from "./draftHandler";
export * from "./prosemirrorHandler";
export * from "./slateHandler";
export * from "./tiptapHandler";
export * from "./quillHandler";
export * from "./monitoringHandler";

import { EditorType } from "../detection/editorDetector";
import { BaseHandler } from "./baseHandler";
import { LexicalHandler } from "./lexicalHandler";
import { DraftHandler } from "./draftHandler";
import { ProseMirrorHandler } from "./prosemirrorHandler";
import { SlateHandler } from "./slateHandler";
import { TipTapHandler } from "./tiptapHandler";
import { QuillHandler } from "./quillHandler";
import { MonitoringHandler } from "./monitoringHandler";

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
    default:
      return new MonitoringHandler();
  }
}
