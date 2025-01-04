import * as React from "react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { Textarea } from "./ui/textarea";
import { Snippet } from "../types";
import { v4 as uuidv4 } from "uuid";

interface Props {
  onClose: () => void;
  onSave: (newSnippet: Snippet) => void;
  initialSnippet?: Snippet; // For editing existing snippets
}

const SnippetEditor: React.FC<Props> = ({
  onClose,
  onSave,
  initialSnippet,
}) => {
  const [trigger, setTrigger] = useState(initialSnippet?.trigger || "");
  const [content, setContent] = useState(initialSnippet?.content || "");
  const [category, setCategory] = useState(
    initialSnippet?.category || "Templates"
  );
  const [type, setType] = useState(initialSnippet?.type || "template");

  const handleSave = () => {
    const newSnippet: Snippet = {
      id: initialSnippet?.id || uuidv4(),
      trigger,
      content,
      category,
      type,
      isFavorite: initialSnippet?.isFavorite || false,
    };
    onSave(newSnippet);
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {initialSnippet ? "Edit Snippet" : "Create Snippet"}
          </DialogTitle>
          <DialogDescription>
            Add a new snippet or edit an existing one.
          </DialogDescription>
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
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="col-span-3"
            />
          </div>
          <div className="grid grid-cols-4 gap-4">
            <Label htmlFor="category" className="text-right">
              Category
            </Label>
            <Select
              onValueChange={setCategory}
              value={category}
              className="col-span-3"
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Templates">Templates</SelectItem>
                <SelectItem value="Messages">Messages</SelectItem>
                <SelectItem value="Code">Code</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-4 gap-4">
            <Label htmlFor="type" className="text-right">
              Type
            </Label>
            <Select onValueChange={setType} value={type} className="col-span-3">
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="template">Template</SelectItem>
                <SelectItem value="message">Message</SelectItem>
                <SelectItem value="code">Code</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SnippetEditor;
