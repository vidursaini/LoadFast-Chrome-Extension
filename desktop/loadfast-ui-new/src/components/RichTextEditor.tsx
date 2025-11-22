import * as React from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  TextCursor,
} from "lucide-react";
import { CURSOR_MARKER } from "../utils/cursorUtils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";

interface RichTextEditorProps {
  content: string;
  onChange: (content: string) => void;
}

const RichTextEditor = ({ content, onChange }: RichTextEditorProps) => {
  console.log("Initial content in RichTextEditor:", content);

  const editor = useEditor({
    extensions: [StarterKit, Underline],
    content: content,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      console.log("Editor HTML output:", html);
      if (html !== "<p></p>") {
        onChange(html);
      }
    },
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none min-h-[150px] p-3 focus:outline-none",
      },
    },
  });

  // Function to insert cursor marker at current cursor position
  const insertCursorMarker = () => {
    if (editor) {
      editor.chain().focus().insertContent(CURSOR_MARKER).run();
    }
  };

  if (!editor) return null;

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="flex items-center gap-0.5 p-1 border-b bg-gray-50">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-2 rounded hover:bg-gray-200 ${
            editor.isActive("bold") ? "bg-gray-200" : ""
          }`}
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-2 rounded hover:bg-gray-200 ${
            editor.isActive("italic") ? "bg-gray-200" : ""
          }`}
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`p-2 rounded hover:bg-gray-200 ${
            editor.isActive("underline") ? "bg-gray-200" : ""
          }`}
        >
          <UnderlineIcon className="w-4 h-4" />
        </button>
        <span className="w-px h-5 bg-gray-300 mx-1" />
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-2 rounded hover:bg-gray-200 ${
            editor.isActive("bulletList") ? "bg-gray-200" : ""
          }`}
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`p-2 rounded hover:bg-gray-200 ${
            editor.isActive("orderedList") ? "bg-gray-200" : ""
          }`}
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <span className="w-px h-5 bg-gray-300 mx-1" />
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={insertCursorMarker}
                className="p-2 rounded hover:bg-gray-200"
              >
                <TextCursor className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Position cursor after insertion</p>
              <p className="text-xs text-gray-500">
                Inserts {"{cursor}"} marker
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
};

export default RichTextEditor;
