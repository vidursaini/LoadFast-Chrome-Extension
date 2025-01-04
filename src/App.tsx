"use client";

import * as React from "react";
import { Command } from "cmdk";
import {
  Plus,
  Search,
  Settings,
  ChevronRight,
  ExternalLink,
  FileText,
  Star,
  MessageSquare,
  Code,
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

  useEffect(() => {
    loadSnippets();
  }, []);

  const loadSnippets = async () => {
    try {
      const result = await chrome.storage.sync.get(["snippets"]);
      setSnippets(result.snippets || []);
    } catch (error) {
      console.error("Error loading snippets:", error);
    }
  };

  const handleAddSnippet = async () => {
    try {
      // Validate required fields
      if (!newSnippet.trigger || !newSnippet.content) {
        alert("Trigger and content are required!");
        return;
      }

      // Check current storage size
      const result = await chrome.storage.sync.get(["snippets"]);
      const currentSnippets = result.snippets || [];

      // Calculate approximate size
      const storageSize = new TextEncoder().encode(
        JSON.stringify([...currentSnippets, newSnippet])
      ).length;

      if (storageSize > 100000) {
        // 100KB limit
        alert("Storage limit reached. Please delete some snippets first.");
        return;
      }

      const snippet = {
        ...newSnippet,
        id: crypto.randomUUID(),
      };

      const updatedSnippets = [...currentSnippets, snippet];
      await chrome.storage.sync.set({ snippets: updatedSnippets });

      // Update local state
      setSnippets(updatedSnippets);
      setIsAddingSnippet(false);

      // Reset form
      setNewSnippet({
        trigger: "",
        content: "",
        type: "text",
        category: "",
        isFavorite: false,
      });

      // Show success message
      alert("Snippet added successfully!");
    } catch (error) {
      console.error("Error adding snippet:", error);
      alert("Failed to add snippet. Please try again.");
    }
  };

  return (
    <div className="w-[800px] h-[600px] bg-white flex flex-col">
      <div className="p-4 border-b flex items-center gap-2">
        <input
          type="text"
          placeholder="Search snippets..."
          className="flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          className="p-2 hover:bg-gray-100 rounded-lg"
          onClick={() => setIsAddingSnippet(true)}
        >
          <Plus className="h-5 w-5" />
        </button>
        <button className="p-2 hover:bg-gray-100 rounded-lg">
          <Settings className="h-5 w-5" />
        </button>
      </div>

      {/* Add Snippet Dialog */}
      {isAddingSnippet && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-lg w-[400px]">
            <h2 className="text-lg font-semibold mb-4">Add New Snippet</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Trigger
                </label>
                <input
                  type="text"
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
                  <option value="Templates">Templates</option>
                  <option value="Messages">Messages</option>
                  <option value="Code">Code</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button
                  onClick={() => setIsAddingSnippet(false)}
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

      <div className="p-2 border-b flex gap-2">
        <button
          className={`px-3 py-1.5 rounded-lg ${
            filter === "all" ? "bg-blue-500 text-white" : "hover:bg-gray-100"
          }`}
          onClick={() => setFilter("all")}
        >
          All
        </button>
        <Button
          variant={filter === "favorites" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("favorites")}
        >
          <Star className="h-4 w-4 mr-1" />
          Favorites
        </Button>
        {/* Add other category buttons */}
      </div>

      <div className="flex-1 overflow-auto p-4">
        {snippets.length === 0 ? (
          <div className="text-center text-gray-500 mt-4">
            No snippets found
            <br />
            Select a snippet to view its content
          </div>
        ) : (
          snippets.map((snippet) => (
            <div
              key={snippet.id}
              className="p-3 hover:bg-gray-50 rounded-lg cursor-pointer mb-2"
              onClick={() => setSelectedSnippet(snippet)}
            >
              <div className="font-medium">{snippet.trigger}</div>
              <div className="text-sm text-gray-500 truncate">
                {snippet.content}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t">
        <button className="w-full bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center justify-center gap-2">
          Open Dashboard
          <ExternalLink className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
