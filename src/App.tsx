"use client";

import * as React from "react";
import { Command } from "cmdk";
import {
  Plus,
  Pencil,
  Search,
  Settings,
  ChevronRight,
  ExternalLink,
  FileText,
  Star,
  MessageSquare,
  Code,
  MessageSquarePlus,
  Bot,
  LucideIcon,
} from "lucide-react";

import { cn } from "./lib/utils";
import { Button } from "./components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./components/ui/tooltip";
import { useToast } from "./components/ui/use-toast";
import { Snippet } from "./types";
import SearchBar from "./components/SearchBar";
import CategoryFilter from "./components/CategoryFilter";
import SnippetList from "./components/SnippetList";
import SnippetDetails from "./components/SnippetDetails";
import SnippetEditor from "./components/SnippetEditor";
import { useEffect, useState } from "react";
import { ScrollArea } from "./components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./components/ui/dialog";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./components/ui/select";

interface Snippet {
  id: string;
  trigger: string;
  content: string;
  category: string;
  type: "text" | "code" | "template" | "message";
  isFavorite: boolean;
}

// Type for category icons mapping
type CategoryIconMap = {
  [key: string]: LucideIcon;
};

// Define category icons mapping
const categoryIcons: CategoryIconMap = {
  templates: FileText,
  messages: MessageSquare,
  code: Code,
  "ai prompts": Bot,
};

// Helper function to get icon component
const getCategoryIcon = (category: string) => {
  const Icon = categoryIcons[category.toLowerCase()] || MessageSquarePlus;
  return <Icon className="h-4 w-4" />;
};

export default function TextExpander() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [filter, setFilter] = useState("all");
  const [selectedSnippet, setSelectedSnippet] = useState<Snippet | null>(null);
  const [isAddingSnippet, setIsAddingSnippet] = useState(false);
  const [newSnippet, setNewSnippet] = useState({
    trigger: "",
    content: "",
    type: "text" as const,
    category: "",
    isFavorite: false,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [storageStats, setStorageStats] = useState({
    totalSnippets: 0,
    usedSpace: "0KB",
    remainingSnippets: 512,
    remainingSpace: "100KB",
  });
  const [isEditingSnippet, setIsEditingSnippet] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState(null);

  useEffect(() => {
    loadSnippets();
  }, []);

  useEffect(() => {
    updateStorageStats();
  }, [snippets]);

  const loadSnippets = async () => {
    try {
      const result = await chrome.storage.sync.get(["snippets"]);
      setSnippets(result.snippets || []);
    } catch (error) {
      console.error("Error loading snippets:", error);
    }
  };

  // Add this helper function to check storage stats
  const getStorageStats = async () => {
    try {
      const { snippets = [] } = await chrome.storage.sync.get("snippets");
      const totalSize = new Blob([JSON.stringify(snippets)]).size;
      const snippetCount = snippets.length;

      console.log("Storage Stats:", {
        totalSnippets: snippetCount,
        usedSpace: `${(totalSize / 1024).toFixed(2)}KB`,
        remainingSnippets: 512 - snippetCount,
        remainingSpace: `${((100 * 1024 - totalSize) / 1024).toFixed(2)}KB`,
      });

      return {
        totalSize,
        snippetCount,
      };
    } catch (error) {
      console.error("Error getting storage stats:", error);
      return { totalSize: 0, snippetCount: 0 };
    }
  };

  const updateStorageStats = async () => {
    const { snippets = [] } = await chrome.storage.sync.get("snippets");
    const totalSize = new Blob([JSON.stringify(snippets)]).size;
    const snippetCount = snippets.length;

    setStorageStats({
      totalSnippets: snippetCount,
      usedSpace: `${(totalSize / 1024).toFixed(2)}KB`,
      remainingSnippets: 512 - snippetCount,
      remainingSpace: `${((100 * 1024 - totalSize) / 1024).toFixed(2)}KB`,
    });
  };

  const handleAddSnippet = async () => {
    const id = crypto.randomUUID();
    const newSnippetWithId = {
      ...newSnippet,
      id,
      category: newSnippet.category.toLowerCase(),
    };

    try {
      // Get current storage stats
      const { totalSize, snippetCount } = await getStorageStats();

      // Check number of existing snippets
      if (snippetCount >= 512) {
        toast({
          title: "Storage limit reached",
          description: `Maximum number of snippets (512) reached. Currently using: ${snippetCount} snippets.`,
          variant: "destructive",
        });
        return;
      }

      // Check size of new snippet
      const snippetSize = new Blob([JSON.stringify(newSnippetWithId)]).size;
      if (snippetSize > 8000) {
        toast({
          title: "Snippet too large",
          description: `Snippet size (${(snippetSize / 1024).toFixed(
            2
          )}KB) exceeds limit of 8KB.`,
          variant: "destructive",
        });
        return;
      }

      // Check if adding new snippet would exceed total size
      if (totalSize + snippetSize > 100000) {
        toast({
          title: "Storage full",
          description: `Adding this snippet (${(snippetSize / 1024).toFixed(
            2
          )}KB) would exceed the total limit of 100KB. Current usage: ${(
            totalSize / 1024
          ).toFixed(2)}KB`,
          variant: "destructive",
        });
        return;
      }

      const updatedSnippets = [...snippets, newSnippetWithId];
      await chrome.storage.sync.set({ snippets: updatedSnippets });
      setSnippets(updatedSnippets);
      setIsAddingSnippet(false);
      setNewSnippet({
        trigger: "",
        content: "",
        type: "text",
        category: "",
        isFavorite: false,
      });

      // Show storage stats after adding
      await getStorageStats();
    } catch (error) {
      console.error("Error adding snippet:", error);
      toast({
        title: "Error adding snippet",
        variant: "destructive",
      });
    }
  };

  const handleToggleFavorite = async (snippetId: string) => {
    const updatedSnippets = snippets.map((s) =>
      s.id === snippetId ? { ...s, isFavorite: !s.isFavorite } : s
    );

    try {
      await chrome.storage.sync.set({ snippets: updatedSnippets });
      setSnippets(updatedSnippets);
    } catch (error) {
      console.error("Error updating favorite:", error);
    }
  };

  const filteredSnippets = snippets.filter((snippet) => {
    // First check if the snippet matches the search query
    const matchesSearch = searchQuery
      ? snippet.trigger.toLowerCase().includes(searchQuery.toLowerCase()) ||
        snippet.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        snippet.content.toLowerCase().includes(searchQuery.toLowerCase())
      : true;

    // Then apply category filters
    const matchesFilter =
      filter === "all"
        ? true
        : filter === "favorites"
        ? snippet.isFavorite
        : snippet.category.toLowerCase() === filter.toLowerCase();

    // Return true only if both conditions are met
    return matchesSearch && matchesFilter;
  });

  // Add console.log for debugging
  console.log({
    filter,
    totalSnippets: snippets.length,
    filteredCount: filteredSnippets.length,
    snippets,
    filteredSnippets,
  });

  const handleUpdateSnippet = async () => {
    const updatedSnippet = {
      ...editingSnippet,
      category: editingSnippet.category.toLowerCase(),
    };

    const updatedSnippets = snippets.map((snippet) =>
      snippet.id === editingSnippet.id ? updatedSnippet : snippet
    );

    await chrome.storage.sync.set({ snippets: updatedSnippets });
    setSnippets(updatedSnippets);
    setIsEditingSnippet(false);
    setEditingSnippet(null);
  };

  const handleDeleteSnippet = async () => {
    const updatedSnippets = snippets.filter(
      (snippet) => snippet.id !== editingSnippet.id
    );

    await chrome.storage.sync.set({ snippets: updatedSnippets });
    setSnippets(updatedSnippets);
    setIsEditingSnippet(false);
    setEditingSnippet(null);
  };

  const checkSnippets = async () => {
    const { snippets } = await chrome.storage.sync.get("snippets");
    console.log("Stored Snippets:", snippets);
  };

  {
    /* Main UI */
  }
  return (
    <div className="w-[800px] h-[600px] bg-white flex flex-col">
      {/* Top Search Bar */}
      <div className="p-4 border-b flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search snippets..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          className="p-2 border bg-blue-500 text-white hover:bg-blue-500/90 rounded-lg"
          onClick={() => setIsAddingSnippet(true)}
        >
          <Plus className="h-5 w-5" />
        </button>
        <button className="p-2 border hover:bg-gray-100 rounded-lg">
          <Settings className="h-5 w-5" />
        </button>
      </div>

      {/* Add Snippet Dialog */}
      {isAddingSnippet && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
          <div className="bg-white rounded-lg w-[500px] p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Add New Snippet</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setNewSnippet((prev) => ({
                      ...prev,
                      isFavorite: !prev.isFavorite,
                    }))
                  }
                  className="hover:bg-transparent"
                >
                  <Star
                    className={cn(
                      "h-5 w-5 transition-colors",
                      newSnippet.isFavorite
                        ? "text-yellow-400 fill-yellow-400"
                        : "text-gray-400 hover:text-yellow-400"
                    )}
                  />
                </Button>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Trigger
                </label>
                <input
                  value={newSnippet.trigger}
                  onChange={(e) =>
                    setNewSnippet({ ...newSnippet, trigger: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder=".example"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Content
                </label>
                <textarea
                  value={newSnippet.content}
                  onChange={(e) =>
                    setNewSnippet({ ...newSnippet, content: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg h-32"
                  placeholder="Snippet content..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Category
                </label>
                <select
                  value={newSnippet.category}
                  onChange={(e) =>
                    setNewSnippet({ ...newSnippet, category: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="">Select category</option>
                  <option value="AI Prompts">AI Prompts</option>
                  <option value="Templates">Templates</option>
                  <option value="Messages">Messages</option>
                  <option value="Code">Code</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button
                  onClick={() => {
                    setIsAddingSnippet(false);
                    setNewSnippet({
                      trigger: "",
                      content: "",
                      type: "text",
                      category: "",
                      isFavorite: false,
                    });
                  }}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddSnippet}
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                >
                  Add Snippet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Category Filters & Buttons at the top */}
      <div className="p-2 border-b flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setFilter("all")}
          className={cn(
            "transition-colors duration-200",
            filter === "all"
              ? "!bg-blue-500 !text-white !border-blue-500"
              : "hover:!bg-gray-200 !border-gray-200"
          )}
        >
          All
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setFilter("favorites")}
          className={cn(
            "transition-colors duration-200",
            filter === "favorites"
              ? "!bg-blue-500 !text-white !border-blue-500"
              : "hover:!bg-gray-200 !border-gray-200"
          )}
        >
          <Star className="h-4 w-4 mr-1" />
          Favorites
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setFilter("ai prompts")}
          className={cn(
            "transition-colors duration-200",
            filter === "ai prompts"
              ? "!bg-blue-500 !text-white !border-blue-500"
              : "hover:!bg-gray-200 !border-gray-200"
          )}
        >
          <Bot className="h-4 w-4 mr-1" />
          AI Prompts
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setFilter("templates")}
          className={cn(
            "transition-colors duration-200",
            filter === "templates"
              ? "!bg-blue-500 !text-white !border-blue-500"
              : "hover:!bg-gray-200 !border-gray-200"
          )}
        >
          <FileText className="h-4 w-4 mr-1" />
          Templates
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setFilter("messages")}
          className={cn(
            "transition-colors duration-200",
            filter === "messages"
              ? "!bg-blue-500 !text-white !border-blue-500"
              : "hover:!bg-gray-200 !border-gray-200"
          )}
        >
          <MessageSquarePlus className="h-4 w-4 mr-1" />
          Messages
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setFilter("code")}
          className={cn(
            "transition-colors duration-200",
            filter === "code"
              ? "!bg-blue-500 !text-white !border-blue-500"
              : "hover:!bg-gray-200 !border-gray-200"
          )}
        >
          <Code className="h-4 w-4 mr-1" />
          Code
        </Button>
      </div>

      {/* Snippets List and Preview Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Pane - Snippets List (30%) */}
        <div className="w-[30%] border-r overflow-y-auto p-1">
          {filteredSnippets.length === 0 ? (
            <div className="text-center text-gray-500 mt-4">
              No snippets found in {filter} category
            </div>
          ) : (
            filteredSnippets.map((snippet) => (
              <div
                key={snippet.id}
                className={cn(
                  "p-3 rounded-lg cursor-pointer mb-2 transition-colors",
                  selectedSnippet?.id === snippet.id
                    ? "bg-blue-50 border border-blue-200"
                    : "hover:bg-gray-50 border border-transparent"
                )}
                onClick={() => setSelectedSnippet(snippet)}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0">
                        {getCategoryIcon(snippet.category)}
                      </div>
                      <div className="font-medium truncate">
                        {snippet.trigger}
                      </div>
                    </div>
                    <div className="text-sm text-gray-500 truncate pl-7">
                      {snippet.content}
                    </div>
                  </div>
                  {snippet.isFavorite && (
                    <Star className="h-4 w-4 text-yellow-400 fill-yellow-400 flex-shrink-0" />
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right Pane - Snippet Preview (70%) */}
        <div className="w-[70%] overflow-y-auto p-6">
          {selectedSnippet ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold">
                    {selectedSnippet.trigger}
                  </h3>
                  <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-700">
                    {selectedSnippet.category}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setEditingSnippet(selectedSnippet);
                    console.log("Editing Snippet:", selectedSnippet);
                    setIsEditingSnippet(true);
                  }}
                  className="text-gray-500 hover:text-blue-500"
                >
                  <Pencil className="h-5 w-5" />
                </button>
              </div>
              <pre className="p-4 bg-gray-50 rounded-lg whitespace-pre-wrap font-mono text-sm">
                {selectedSnippet.content}
              </pre>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-gray-500">
              Select a snippet to view its content
            </div>
          )}
        </div>
      </div>

      {/* Bottom Stats and Dashboard Button */}
      <div className="px-4 py-2 border-t flex justify-between items-center">
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
            {storageStats.totalSnippets}/512 snippets
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            {storageStats.usedSpace} used / {storageStats.remainingSpace}{" "}
            remaining
          </div>
        </div>
        <button className="bg-blue-500 text-white px-2 py-1 rounded text-xs hover:bg-blue-600 flex items-center gap-1">
          Dashboard
          <ExternalLink className="h-3 w-3" />
        </button>
      </div>

      {/* Edit Snippet Dialog */}
      {isEditingSnippet && editingSnippet && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
          <div className="bg-white rounded-lg w-[500px] p-6">
            <h2 className="text-xl font-semibold">Edit Snippet</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Trigger
                </label>
                <input
                  value={editingSnippet.trigger}
                  onChange={(e) =>
                    setEditingSnippet({
                      ...editingSnippet,
                      trigger: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Content
                </label>
                <textarea
                  value={editingSnippet.content}
                  onChange={(e) =>
                    setEditingSnippet({
                      ...editingSnippet,
                      content: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg h-32"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Category
                </label>
                <select
                  value={editingSnippet.category}
                  onChange={(e) =>
                    setEditingSnippet({
                      ...editingSnippet,
                      category: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="templates">Templates</option>
                  <option value="messages">Messages</option>
                  <option value="code">Code</option>
                  <option value="ai prompts">AI Prompts</option>
                </select>
              </div>
              <div className="flex justify-between mt-6">
                <button
                  onClick={handleDeleteSnippet}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  Delete Snippet
                </button>
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsEditingSnippet(false)}
                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleUpdateSnippet}
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
