import * as React from "react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Snippet } from "../types";
import { v4 as uuidv4 } from "uuid";
import RichTextEditor from "./RichTextEditor";

interface Props {
  onClose: () => void;
  onSave: (newSnippet: Snippet) => void;
  initialSnippet?: Snippet;
}

const SnippetEditor: React.FC<Props> = ({
  onClose,
  onSave,
  initialSnippet,
}) => {
  const [trigger, setTrigger] = useState(initialSnippet?.trigger || "");
  const [content, setContent] = useState(initialSnippet?.content || "");
  const [category, setCategory] = useState(initialSnippet?.category || "");

  const handleSave = () => {
    const newSnippet: Snippet = {
      id: initialSnippet?.id || uuidv4(),
      trigger,
      content,
      category,
      isFavorite: initialSnippet?.isFavorite || false,
    };
    onSave(newSnippet);
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {initialSnippet ? "Edit Snippet" : "Add New Snippet"}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 gap-4">
            <Label htmlFor="trigger" className="text-right">
              Trigger
            </Label>
            <Input
              id="trigger"
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              className="col-span-3"
            />
          </div>
          <div className="grid grid-cols-4 gap-4">
            <Label htmlFor="content" className="text-right">
              Content
            </Label>
            <div className="col-span-3">
              <RichTextEditor content={content} onChange={setContent} />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-4">
            <Label htmlFor="category" className="text-right">
              Category
            </Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="col-span-3">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="text">Text</SelectItem>
                <SelectItem value="code">Code</SelectItem>
                <SelectItem value="template">Template</SelectItem>
                <SelectItem value="message">Message</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SnippetEditor;
