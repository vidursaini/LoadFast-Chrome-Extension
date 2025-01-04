import * as React from "react";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";
import { ScrollArea } from "./ui/scroll-area";
import { Snippet } from "../types";
import { Edit2, Trash2, Copy } from "lucide-react";

interface Props {
  snippets: Snippet[];
  selectedSnippet: Snippet | null;
  setSelectedSnippet: (snippet: Snippet | null) => void;
  copyToClipboard: (toastOptions: {
    title: string;
    description: string;
    variant?: "default" | "destructive";
  }) => void;
  handleSnippetDelete: (snippetId: string) => void;
  categoryColors: Record<string, string>;
}

const SnippetList: React.FC<Props> = ({
  snippets,
  selectedSnippet,
  setSelectedSnippet,
  copyToClipboard,
  handleSnippetDelete,
  categoryColors,
}) => {
  const getIconForType = (type: Snippet["type"]): React.ElementType => {
    switch (type) {
      case "template":
        return FileText;
      case "message":
        return MessageSquare;
      case "code":
        return Code;
      default:
        return Hash;
    }
  };

  return (
    <div className="w-1/3 border-r bg-white/60">
      <ScrollArea className="h-full">
        <div className="p-2 space-y-1">
          {snippets.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No snippets found
            </div>
          ) : (
            snippets.map((snippet) => {
              const Icon = getIconForType(snippet.type);
              return (
                <div
                  key={snippet.id}
                  className={cn(
                    "group flex items-center justify-between rounded-md px-2 py-2 hover:bg-white text-sm cursor-pointer transition-all duration-200",
                    selectedSnippet?.id === snippet.id
                      ? "bg-white shadow-md"
                      : "bg-white/80"
                  )}
                  onClick={() => setSelectedSnippet(snippet)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={cn(
                        "flex items-center justify-center rounded p-1",
                        categoryColors[snippet.category]
                      )}
                    >
                      <Icon className="h-4 w-4 text-white" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="font-medium flex items-center">
                        {snippet.trigger}
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 ml-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard
                                  .writeText(snippet.content)
                                  .then(() => {
                                    copyToClipboard({
                                      title: "Copied to clipboard",
                                      description:
                                        "The snippet has been copied to your clipboard.",
                                    });
                                  })
                                  .catch((err) => {
                                    console.error("Failed to copy: ", err);
                                    copyToClipboard({
                                      title: "Failed to copy",
                                      description:
                                        "An error occurred while copying the snippet.",
                                      variant: "destructive",
                                    });
                                  });
                              }}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Copy snippet</TooltipContent>
                        </Tooltip>
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {snippet.content.split("\n")[0]}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSnippetDelete(snippet.id);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default SnippetList;
