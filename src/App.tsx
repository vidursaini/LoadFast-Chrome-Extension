"use client";

import * as React from "react";
import { Command } from "cmdk";
import {
  Plus,
  Pencil,
  Search,
  Settings,
  Tag,
  ChevronRight,
  Download,
  Upload,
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
import { Snippet as SnippetType } from "./types.d";
import SearchBar from "./components/SearchBar";
import CategoryFilter from "./components/CategoryFilter";
import SnippetList from "./components/SnippetList";
import SnippetDetails from "./components/SnippetDetails";
import SnippetEditor from "./components/SnippetEditor";
import { useEffect, useState, useRef } from "react";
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
import RichTextEditor from "./components/RichTextEditor";
import CategoryManager from "./components/CategoryManager";
import DOMPurify from "dompurify";
import { v4 as uuidv4 } from "uuid";
import { stripHtmlTags } from "./lib/utils";
import { sanitizeHtml } from "./utils/htmlUtils";
import { snippetService } from "./lib/snippetService";
import { categoryService, AVAILABLE_ICONS, AVAILABLE_COLORS } from "./lib/categoryService";
import { clearLegacyKeys, ensureLocalData } from "./lib/localData";
import {
  backupFileName,
  describeImport,
  exportBackup,
  importBackupText,
} from "./lib/backup";
import type { Category } from "./types.d";
import * as LucideIcons from "lucide-react";

const OFFLINE_NOTE =
  "LoadFast now runs fully offline. Your snippets are stored only in this browser. Use Export to back them up.";

// The popup can close when a file picker opens, so Import runs in a full
// extension tab (popup.html?view=tab). This is a local extension page, not a
// website.
const isTabView = () =>
  new URLSearchParams(window.location.search).get("view") === "tab";

// Type for category icons mapping
type CategoryIconMap = {
  [key: string]: LucideIcon;
};

// Define fallback category icons mapping (for backwards compatibility)
const fallbackCategoryIcons: CategoryIconMap = {
  templates: FileText,
  messages: MessageSquare,
  code: Code,
  "ai prompts": Bot,
};

// Helper function to get icon component dynamically
const getDynamicIcon = (iconName: string): LucideIcon => {
  const Icon = (LucideIcons as any)[iconName];
  return Icon || LucideIcons.Folder;
};

// Helper function to get icon component (with categories support)
const getCategoryIcon = (category: string, categories?: Category[]) => {
  // If we have dynamic categories, look up the icon
  if (categories && categories.length > 0) {
    const found = categories.find(
      (c) => c.name.toLowerCase() === category.toLowerCase()
    );
    if (found) {
      const Icon = getDynamicIcon(found.icon);
      return <Icon className="h-4 w-4" style={{ color: found.color }} />;
    }
  }

  // Fallback to hardcoded icons
  const Icon = fallbackCategoryIcons[category.toLowerCase()] || MessageSquarePlus;
  return <Icon className="h-4 w-4" />;
};

// Legacy helper function for backwards compatibility
const getCategoryIconLegacy = (category: string) => {
  const Icon = fallbackCategoryIcons[category.toLowerCase()] || MessageSquarePlus;
  return <Icon className="h-4 w-4" />;
};

// Add this utility function at the top of the file
const stripHtmlAndTruncate = (html: string) => {
  // Process HTML to properly handle line breaks
  const processedHtml = html
    .replace(/<br\s*\/?>/gi, "\n") // Replace <br> tags with newlines
    .replace(/<p\s*.*?>(.*?)<\/p>/gi, "$1\n") // Replace <p> tags with content + newline
    .replace(/<div\s*.*?>(.*?)<\/div>/gi, "$1\n"); // Replace <div> tags with content + newline

  // Create DOM element to safely strip remaining HTML
  const div = document.createElement("div");
  div.innerHTML = processedHtml;

  // Get the text content with preserved line breaks
  const fullText = div.textContent || div.innerText || "";

  // Split by newlines to get separate lines
  const lines = fullText.split(/\n/).filter((line) => line.trim().length > 0);

  // If no content, return empty string
  if (lines.length === 0) return "";

  // Get the first line
  let firstLine = lines[0].trim();

  // Truncate first line if it's too long (more than 35 characters)
  const MAX_LINE_LENGTH = 35;
  const isFirstLineTooLong = firstLine.length > MAX_LINE_LENGTH;

  if (isFirstLineTooLong) {
    // Try to break at word boundary
    const truncated = firstLine.substring(0, MAX_LINE_LENGTH);
    const lastSpace = truncated.lastIndexOf(" ");

    if (lastSpace > MAX_LINE_LENGTH * 0.7) {
      firstLine = truncated.substring(0, lastSpace);
    } else {
      firstLine = truncated;
    }
  }

  // Add ellipsis if there are additional non-empty lines OR if the first line was truncated
  const hasMoreContent = lines.length > 1 || isFirstLineTooLong;

  return firstLine + (hasMoreContent ? "..." : "");
};

// Add this helper function at the top level
const isDuplicateTrigger = (
  trigger: string,
  snippets: SnippetType[],
  currentId?: string
): boolean => {
  return snippets.some(
    (snippet) => snippet.trigger === trigger && snippet.id !== currentId // Exclude current snippet when editing
  );
};

// Settings menu: offline note plus Export and Import.
const BackupMenu = ({
  onExport,
  onImport,
}: {
  onExport: () => void;
  onImport: () => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Settings"
        className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded-lg transition-colors"
      >
        <span className="w-6 h-6 bg-gray-200 flex justify-center items-center rounded-full">
          <Settings className="h-4 w-4 text-gray-600" />
        </span>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-50">
          <div className="p-1">
            <p className="px-4 py-3 text-sm text-gray-700 border-b">
              {OFFLINE_NOTE}
            </p>
            <div className="py-1">
              <button
                onClick={() => {
                  setIsOpen(false);
                  onExport();
                }}
                className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                <Download className="h-4 w-4" />
                Export snippets
              </button>
              <button
                onClick={() => {
                  setIsOpen(false);
                  onImport();
                }}
                className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                <Upload className="h-4 w-4" />
                Import snippets
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function TextExpander() {
  // Short status line shown above the offline note (export, import, errors).
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = ({
    title,
    description,
    variant,
  }: {
    title: string;
    description: string;
    variant?: "destructive";
  }) => {
    setNotice({ text: `${title}. ${description}`, isError: variant === "destructive" });
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 8000);
  };
  const [snippets, setSnippets] = useState<SnippetType[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [filter, setFilter] = useState("all");
  const [selectedSnippet, setSelectedSnippet] = useState<SnippetType | null>(
    null
  );
  const [isAddingSnippet, setIsAddingSnippet] = useState(false);
  const [newSnippet, setNewSnippet] = useState({
    trigger: "",
    label: "",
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
  const [editingSnippet, setEditingSnippet] = useState<SnippetType | null>(
    null
  );
  const [triggerError, setTriggerError] = useState<string>("");
  const [isValidTrigger, setIsValidTrigger] = useState<boolean>(true);
  const addModalRef = useRef<HTMLDivElement>(null);
  const editModalRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load snippets and categories from chrome.storage.local. ensureLocalData
  // fills in missing fields and creates any category a snippet uses, so the
  // category picker always has options. It never removes anything.
  const loadLocalData = async () => {
    try {
      await clearLegacyKeys();
      const data = await ensureLocalData();
      setSnippets(data.snippets);
      setCategories(data.categories);
    } catch (error) {
      console.error("[LoadFast] Error loading local data:", error);
    }
  };

  useEffect(() => {
    loadLocalData();

    // Keep the list in sync when storage changes (import, category rename,
    // another LoadFast window).
    const handleStorageChange = (changes: {
      [key: string]: chrome.storage.StorageChange;
    }) => {
      if (changes.snippets) {
        const next = changes.snippets.newValue;
        setSnippets(Array.isArray(next) ? next : []);
      }
      if (changes.categories) {
        const next = changes.categories.newValue;
        setCategories(Array.isArray(next) ? next : []);
      }
    };
    chrome.storage.local.onChanged.addListener(handleStorageChange);

    if (isTabView() && new URLSearchParams(window.location.search).get("import") === "1") {
      toast({
        title: "Import snippets",
        description: "Click Import at the bottom to choose your backup file.",
      });
    }

    // Auto-focus the search input when the component mounts
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }

    // Add global styles for RichTextEditor toolbar
    const styleElement = document.createElement("style");
    styleElement.innerHTML = `
      .tiptap-toolbar, .tiptap .toolbar, .tiptap [role="toolbar"] {
        position: sticky;
        top: 0;
        background-color: white;
        z-index: 20;
        padding: 8px;
        border-bottom: 1px solid #e5e7eb;
      }
      .ProseMirror {
        min-height: 200px;
        padding: 16px;
        overflow-y: auto;
        max-height: calc(90vh - 15rem);
      }
      .tiptap-editor {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
    `;
    document.head.appendChild(styleElement);

    // Cleanup styles on component unmount
    return () => {
      if (styleElement.parentNode) {
        styleElement.parentNode.removeChild(styleElement);
      }
      chrome.storage.local.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  useEffect(() => {
    updateStorageStats();
  }, [snippets]);

  useEffect(() => {
    // Handle clicks outside the modal to close it
    const handleClickOutside = (event: MouseEvent) => {
      if (
        isAddingSnippet &&
        addModalRef.current &&
        !addModalRef.current.contains(event.target as Node)
      ) {
        closeAddModal();
      }
      if (
        isEditingSnippet &&
        editModalRef.current &&
        !editModalRef.current.contains(event.target as Node)
      ) {
        closeEditModal();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isAddingSnippet, isEditingSnippet]);

  const closeAddModal = () => {
    setIsAddingSnippet(false);
    setNewSnippet({
      trigger: "",
      label: "",
      content: "",
      type: "text",
      category: "",
      isFavorite: false,
    });
    setTriggerError("");
    setIsValidTrigger(true);
  };

  const closeEditModal = () => {
    setIsEditingSnippet(false);
    setTriggerError("");
    setIsValidTrigger(true);
  };

  const handleExport = async () => {
    try {
      const backup = await exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = backupFileName();
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast({
        title: "Export ready",
        description: `Saved ${backup.snippets.length} snippet${backup.snippets.length === 1 ? "" : "s"} to ${link.download}.`,
      });
    } catch (error) {
      console.error("[LoadFast] Export failed:", error);
      toast({
        title: "Export failed",
        description: "Could not create the backup file. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleImportClick = () => {
    if (!isTabView()) {
      chrome.tabs.create({
        url: chrome.runtime.getURL("/popup.html?view=tab&import=1"),
      });
      window.close();
      return;
    }
    fileInputRef.current?.click();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const summary = await importBackupText(await file.text());
      await loadLocalData();
      toast({ title: "Import finished", description: describeImport(summary) });
    } catch (error: any) {
      console.error("[LoadFast] Import failed:", error);
      toast({
        title: "Import failed",
        description: error?.message || "Could not read this file.",
        variant: "destructive",
      });
    }
  };

  // Add this helper function to check storage stats
  const getStorageStats = async () => {
    try {
      const { snippets = [] } = await chrome.storage.local.get("snippets");
      const totalSize = new Blob([JSON.stringify(snippets)]).size;
      const snippetCount = snippets.length;

      console.log("Storage Stats:", {
        totalSnippets: snippetCount,
        usedSpace: `${(totalSize / 1024).toFixed(2)}KB`,
        // With local storage, we have much higher limits - using a large number to indicate effectively unlimited
        remainingSnippets: 1000000,
        remainingSpace: `${((5 * 1024 * 1024 - totalSize) / 1024).toFixed(
          2
        )}KB`,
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
    const { snippets = [] } = await chrome.storage.local.get("snippets");
    const totalSize = new Blob([JSON.stringify(snippets)]).size;
    const snippetCount = snippets.length;

    setStorageStats({
      totalSnippets: snippetCount,
      usedSpace: `${(totalSize / 1024).toFixed(2)}KB`,
      // With local storage, we have much higher limits - using a large number to indicate effectively unlimited
      remainingSnippets: 1000000,
      remainingSpace: `${((5 * 1024 * 1024 - totalSize) / 1024).toFixed(2)}KB`,
    });
  };

  const handleAddClick = () => {
    setIsAddingSnippet(true);
  };

  const showSaveError = (what: string) => {
    toast({
      title: "Something went wrong",
      description: `Could not ${what}. Please try again.`,
      variant: "destructive",
    });
  };

  const handleAddSnippet = async () => {
    try {
      if (isDuplicateTrigger(newSnippet.trigger, snippets)) {
        setTriggerError(
          "This trigger word already exists. Please use a different trigger."
        );
        return;
      }

      // Save the snippet to chrome.storage.local
      const createdSnippet = await snippetService.createSnippet({
        trigger: newSnippet.trigger,
        label: newSnippet.label,
        content: DOMPurify.sanitize(newSnippet.content),
        category: newSnippet.category,
        type: newSnippet.type,
        isFavorite: newSnippet.isFavorite,
      });

      setSnippets((prev) => [...prev, createdSnippet]);
      setIsAddingSnippet(false);
      setTriggerError("");
      setNewSnippet({
        trigger: "",
        label: "",
        content: "",
        type: "text",
        category: "",
        isFavorite: false,
      });
    } catch (error) {
      console.error("Error adding snippet:", error);
      showSaveError("save the snippet");
    }
  };

  const handleToggleFavorite = async (snippetId: string) => {
    try {
      const snippet = snippets.find((s) => s.id === snippetId);
      if (!snippet) return;

      const updatedSnippet = {
        ...snippet,
        isFavorite: !snippet.isFavorite,
      };

      await snippetService.updateSnippet(updatedSnippet);

      setSnippets((prev) =>
        prev.map((s) => (s.id === snippetId ? updatedSnippet : s))
      );
    } catch (error) {
      console.error("Error updating favorite:", error);
      showSaveError("update the favorite");
    }
  };

  const filteredSnippets = snippets.filter((snippet) => {
    // If no search query, just apply category filters
    if (!searchQuery.trim()) {
      const matchesFilter =
        filter === "all"
          ? true
          : filter === "favorites"
          ? snippet.isFavorite
          : snippet.category.toLowerCase() === filter.toLowerCase();
      return matchesFilter;
    }

    // Split search query into individual terms for more flexible matching
    const searchTerms = searchQuery.toLowerCase().trim().split(/\s+/);

    // Check if each field contains the search terms (non-consecutive matching)
    const triggerText = snippet.trigger.toLowerCase();
    const labelText = (snippet.label || "").toLowerCase();
    const categoryText = snippet.category.toLowerCase();
    const contentText = snippet.content.toLowerCase();

    // Check if all terms are found in any field
    const matchesSearch = searchTerms.every(
      (term) =>
        triggerText.includes(term) ||
        labelText.includes(term) ||
        categoryText.includes(term) ||
        contentText.includes(term)
    );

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
    try {
      if (!editingSnippet) return;

      // Log basic information
      console.log("[LoadFast] Updating snippet:", editingSnippet.id);

      if (
        isDuplicateTrigger(editingSnippet.trigger, snippets, editingSnippet.id)
      ) {
        setTriggerError(
          "This trigger word already exists. Please use a different trigger."
        );
        return;
      }

      // Create a fresh copy with all fields explicitly specified
      const snippetToUpdate = {
        id: editingSnippet.id,
        trigger: editingSnippet.trigger,
        label: editingSnippet.label || editingSnippet.trigger, // Ensure label is never empty
        content: editingSnippet.content,
        category: editingSnippet.category,
        type: editingSnippet.type || "text",
        isFavorite: editingSnippet.isFavorite,
      };

      // Save the change to chrome.storage.local
      const updatedSnippet = await snippetService.updateSnippet(
        snippetToUpdate
      );

      // Reload all snippets from storage to ensure we're using the latest data
      const { snippets: freshSnippets } = await chrome.storage.local.get(
        "snippets"
      );

      // Update state with fresh data from storage
      setSnippets(freshSnippets);

      // Find the updated snippet in the freshly loaded data
      const freshUpdatedSnippet = freshSnippets.find(
        (s: any) => s.id === updatedSnippet.id
      );

      // Update the selected snippet if it's the one being edited
      if (selectedSnippet?.id === updatedSnippet.id && freshUpdatedSnippet) {
        setSelectedSnippet(freshUpdatedSnippet);
      }

      setIsEditingSnippet(false);
      setTriggerError("");
      setEditingSnippet(null);
    } catch (error) {
      console.error("Error updating snippet:", error);
      showSaveError("save your changes");
    }
  };

  const handleDeleteSnippet = async () => {
    if (!editingSnippet) return;

    try {
      console.log(
        "[LoadFast] Attempting to delete snippet:",
        editingSnippet.id
      );

      // Add a try/catch specifically for the service call
      await snippetService.deleteSnippet(editingSnippet.id);
      console.log(
        "[LoadFast] Snippet deleted successfully:",
        editingSnippet.id
      );

      console.log("[LoadFast] Updating UI after deletion");
      setSnippets((prev) => {
        const newSnippets = prev.filter(
          (snippet) => snippet.id !== editingSnippet.id
        );
        console.log("[LoadFast] Snippets after deletion:", newSnippets.length);
        return newSnippets;
      });

      // Clear the selected snippet if it's the one being deleted
      if (selectedSnippet?.id === editingSnippet.id) {
        console.log("[LoadFast] Clearing selected snippet");
        setSelectedSnippet(null);
      }

      setIsEditingSnippet(false);
      setEditingSnippet(null);
      console.log("[LoadFast] Delete operation completed");
    } catch (error) {
      console.error("[LoadFast] Fatal error deleting snippet:", error);
      showSaveError("delete the snippet");
    }
  };

  const checkSnippets = async () => {
    const { snippets } = await chrome.storage.local.get("snippets");
    console.log("Stored Snippets:", snippets);
  };

  const handleTriggerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTrigger = e.target.value;
    setNewSnippet({ ...newSnippet, trigger: newTrigger });

    // Real-time validation
    if (isDuplicateTrigger(newTrigger, snippets)) {
      setTriggerError(
        "This trigger word already exists. Please use a different trigger."
      );
      setIsValidTrigger(false);
    } else {
      setTriggerError("");
      setIsValidTrigger(true);
    }
  };

  const handleEditTriggerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTrigger = e.target.value;
    setEditingSnippet({
      ...editingSnippet!,
      trigger: newTrigger,
    });

    // Real-time validation
    if (isDuplicateTrigger(newTrigger, snippets, editingSnippet?.id)) {
      setTriggerError(
        "This trigger word already exists. Please use a different trigger."
      );
      setIsValidTrigger(false);
    } else {
      setTriggerError("");
      setIsValidTrigger(true);
    }
  };

  const validateTrigger = (trigger: string, currentId?: string) => {
    const isDuplicate = snippets.some(
      (snippet) => snippet.trigger === trigger && snippet.id !== currentId
    );

    if (isDuplicate) {
      setTriggerError(
        "This trigger word already exists. Please use a different trigger."
      );
      setIsValidTrigger(false);
    } else {
      setTriggerError("");
      setIsValidTrigger(true);
    }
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
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search snippets..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="default"
                size="icon"
                className="ml-2 !bg-blue-500 !text-white hover:!bg-blue-600"
                onClick={handleAddClick}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add new snippet</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="ml-2"
                onClick={() => setShowCategoryManager(true)}
              >
                <Tag className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Manage Categories</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <BackupMenu onExport={handleExport} onImport={handleImportClick} />
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImportFile}
        />
      </div>

      {/* Add Snippet Dialog */}
      {isAddingSnippet && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
          <div
            ref={addModalRef}
            className="bg-white rounded-lg w-[800px] p-6 max-h-[117vh] flex flex-col"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Add New Snippet</h2>
              <button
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
              </button>
            </div>
            <div className="flex flex-1 overflow-hidden">
              {/* Left column - Label, Trigger, Category - Fixed position */}
              <div className="w-1/4 pr-6 overflow-y-auto max-h-[calc(117vh-11rem)] flex-shrink-0">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold mb-1">
                      Label
                    </label>
                    <p className="text-xs text-gray-500 mb-1">
                      A descriptive name for your snippet that helps you
                      identify it
                    </p>
                    <input
                      type="text"
                      value={newSnippet.label}
                      onChange={(e) =>
                        setNewSnippet({ ...newSnippet, label: e.target.value })
                      }
                      placeholder="My Greeting Snippet"
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold mb-1">
                      Trigger
                    </label>
                    <p className="text-xs text-gray-500 mb-1">
                      The text you'll type to expand this snippet (e.g. .hello,
                      @thanks)
                    </p>
                    <input
                      value={newSnippet.trigger}
                      onChange={(e) => {
                        const newTrigger = e.target.value;
                        setNewSnippet({ ...newSnippet, trigger: newTrigger });
                        validateTrigger(newTrigger);
                      }}
                      className={cn(
                        "w-full px-3 py-2 border rounded-lg transition-colors",
                        !isValidTrigger
                          ? "border-red-500 bg-red-50"
                          : "border-gray-200"
                      )}
                      placeholder=".example"
                    />
                    {triggerError && (
                      <p className="text-red-500 text-sm mt-1">
                        {triggerError}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-bold mb-1">
                      Category
                    </label>
                    <select
                      value={newSnippet.category}
                      onChange={(e) =>
                        setNewSnippet({
                          ...newSnippet,
                          category: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right column - Content with sticky header */}
              <div className="w-3/4 flex flex-col max-h-[calc(117vh-11rem)] overflow-hidden">
                <div className="sticky top-0 bg-white z-10 mb-2">
                  <label className="block text-sm font-bold mb-1">
                    Content
                  </label>
                </div>
                <div className="flex-1 overflow-y-auto rounded-lg border border-gray-200">
                  <RichTextEditor
                    content={newSnippet.content}
                    onChange={(content) =>
                      setNewSnippet({ ...newSnippet, content: content })
                    }
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6 pt-4 border-t">
              <button
                onClick={closeAddModal}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleAddSnippet}
                disabled={
                  !isValidTrigger ||
                  !newSnippet.trigger ||
                  !newSnippet.content ||
                  !newSnippet.category ||
                  !newSnippet.label
                }
                className={cn(
                  "px-4 py-2 rounded-lg transition-colors",
                  isValidTrigger &&
                    newSnippet.trigger &&
                    newSnippet.content &&
                    newSnippet.category &&
                    newSnippet.label
                    ? "bg-blue-500 text-white hover:bg-blue-600"
                    : "bg-gray-300 text-gray-500 cursor-not-allowed"
                )}
              >
                Add Snippet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Filters & Buttons at the top */}
      <div className="p-2 border-b flex gap-2 items-center flex-wrap">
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

        {/* Dynamic category buttons */}
        {categories.map((category) => {
          const IconComponent = getDynamicIcon(category.icon);
          const isActive = filter.toLowerCase() === category.name.toLowerCase();
          return (
            <Button
              key={category.id}
              variant="outline"
              size="sm"
              onClick={() => setFilter(category.name.toLowerCase())}
              className={cn(
                "transition-colors duration-200",
                isActive
                  ? "!text-white !border-transparent"
                  : "hover:!bg-gray-200 !border-gray-200"
              )}
              style={isActive ? { backgroundColor: category.color, borderColor: category.color } : undefined}
            >
              <IconComponent
                className="h-4 w-4 mr-1"
                style={!isActive ? { color: category.color } : undefined}
              />
              {category.name}
            </Button>
          );
        })}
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
                    ? "bg-blue-500 text-white"
                    : "hover:bg-gray-50 border border-transparent"
                )}
                onClick={() => setSelectedSnippet(snippet)}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <div
                        className={cn(
                          "flex-shrink-0",
                          selectedSnippet?.id === snippet.id
                            ? "text-white"
                            : "text-gray-500"
                        )}
                      >
                        {getCategoryIcon(snippet.category, categories)}
                      </div>
                      <div className="font-medium truncate">
                        {snippet.label || snippet.trigger}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pl-7 pr-2">
                      <div
                        className={cn(
                          "text-sm truncate w-full",
                          selectedSnippet?.id === snippet.id
                            ? "text-white/80"
                            : "text-gray-500"
                        )}
                      >
                        {stripHtmlAndTruncate(snippet.content)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        "text-xs px-2 py-0.5 rounded-full",
                        selectedSnippet?.id === snippet.id
                          ? "bg-white/20 text-white font-medium"
                          : "bg-gray-100 text-gray-600"
                      )}
                    >
                      {snippet.trigger}
                    </div>
                    {snippet.isFavorite && (
                      <Star
                        className={cn(
                          "h-4 w-4 flex-shrink-0",
                          selectedSnippet?.id === snippet.id
                            ? "text-white fill-white"
                            : "text-yellow-400 fill-yellow-400"
                        )}
                      />
                    )}
                  </div>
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
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-semibold">
                    {selectedSnippet.label || selectedSnippet.trigger}
                  </h3>
                  <span className="text-sm px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                    {selectedSnippet.trigger}
                  </span>
                  <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-700 flex items-center gap-1">
                    <span className="flex-shrink-0">
                      {getCategoryIcon(selectedSnippet.category, categories)}
                    </span>
                    {selectedSnippet.category}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleFavorite(selectedSnippet.id)}
                    className="text-gray-500 hover:text-yellow-400"
                  >
                    <Star
                      className={cn(
                        "h-5 w-5 transition-colors",
                        selectedSnippet.isFavorite
                          ? "text-yellow-400 fill-yellow-400"
                          : "text-gray-400 hover:text-yellow-400"
                      )}
                    />
                  </button>
                  <button
                    onClick={() => {
                      setEditingSnippet(selectedSnippet);
                      setIsEditingSnippet(true);
                    }}
                    className="text-gray-500 hover:text-blue-500"
                  >
                    <Pencil className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div
                className="prose prose-sm p-4 bg-gray-50 rounded-lg"
                dangerouslySetInnerHTML={{
                  __html: sanitizeHtml(selectedSnippet.content),
                }}
              />
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-gray-500">
              Select a snippet to view its content
            </div>
          )}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={cn(
            "px-4 py-1.5 border-t text-xs flex items-center justify-between gap-2",
            notice.isError ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"
          )}
        >
          <span>{notice.text}</span>
          <button
            onClick={() => setNotice(null)}
            className="underline flex-shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Offline note */}
      <div className="px-4 py-1.5 border-t bg-blue-50 text-xs text-blue-900">
        {OFFLINE_NOTE}
      </div>

      {/* Bottom bar: local backup and shortcut */}
      <div className="px-4 py-2 border-t flex justify-between items-center gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={handleExport}
            className="bg-blue-500 text-white px-2 py-1 rounded text-xs hover:bg-blue-600 flex items-center gap-1 flex-shrink-0"
          >
            <Download className="h-3 w-3" />
            Export
          </button>
          <button
            onClick={handleImportClick}
            className="border border-gray-300 text-gray-700 px-2 py-1 rounded text-xs hover:bg-gray-100 flex items-center gap-1 flex-shrink-0"
          >
            <Upload className="h-3 w-3" />
            Import
          </button>
        </div>
        <div className="text-xs text-gray-500 flex items-center">
          <span className="mr-1">Shortcut:</span>
          <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-gray-700 font-mono">
            {
              navigator.platform.includes("Mac")
                ? "⌘+⇧+L" // Command+Shift+L for Mac
                : navigator.platform.includes("Win")
                ? "Ctrl+Shift+L" // Ctrl+Shift+L for Windows
                : "Alt+Shift+L" // Alt+Shift+L for Linux/others
            }
          </kbd>
        </div>
      </div>

      {/* Category Manager Dialog */}
      <CategoryManager
        isOpen={showCategoryManager}
        onClose={() => setShowCategoryManager(false)}
        categories={categories}
        onCategoriesChange={setCategories}
      />

      {/* Edit Snippet Dialog */}
      {isEditingSnippet && editingSnippet && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
          <div
            ref={editModalRef}
            className="bg-white rounded-lg w-[800px] p-6 max-h-[117vh] flex flex-col"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Edit Snippet</h2>
              <button
                onClick={() =>
                  setEditingSnippet({
                    ...editingSnippet,
                    isFavorite: !editingSnippet.isFavorite,
                  })
                }
                className="hover:bg-transparent"
              >
                <Star
                  className={cn(
                    "h-5 w-5 transition-colors",
                    editingSnippet.isFavorite
                      ? "text-yellow-400 fill-yellow-400"
                      : "text-gray-400 hover:text-yellow-400"
                  )}
                />
              </button>
            </div>
            <div className="flex flex-1 overflow-hidden">
              {/* Left column - Label, Trigger, Category - Fixed position */}
              <div className="w-1/4 pr-6 overflow-y-auto max-h-[calc(117vh-11rem)] flex-shrink-0">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold mb-1">
                      Label
                    </label>
                    <p className="text-xs text-gray-500 mb-1">
                      A descriptive name for your snippet that helps you
                      identify it
                    </p>
                    <input
                      type="text"
                      value={editingSnippet.label || ""}
                      onChange={(e) =>
                        setEditingSnippet({
                          ...editingSnippet,
                          label: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold mb-1">
                      Trigger
                    </label>
                    <p className="text-xs text-gray-500 mb-1">
                      The text you'll type to expand this snippet (e.g. .hello,
                      @thanks)
                    </p>
                    <input
                      type="text"
                      value={editingSnippet.trigger}
                      onChange={(e) => {
                        const newTrigger = e.target.value;
                        setEditingSnippet({
                          ...editingSnippet,
                          trigger: newTrigger,
                        });
                        validateTrigger(newTrigger, editingSnippet.id);
                      }}
                      className={cn(
                        "w-full px-3 py-2 border rounded-lg transition-colors",
                        !isValidTrigger
                          ? "border-red-500 bg-red-50"
                          : "border-gray-200"
                      )}
                    />
                    {triggerError && (
                      <p className="text-red-500 text-sm mt-1">
                        {triggerError}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-bold mb-1">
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
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right column - Content with sticky header */}
              <div className="w-3/4 flex flex-col max-h-[calc(117vh-11rem)] overflow-hidden">
                <div className="sticky top-0 bg-white z-10 mb-2">
                  <label className="block text-sm font-bold mb-1">
                    Content
                  </label>
                </div>
                <div className="flex-1 overflow-y-auto rounded-lg border border-gray-200">
                  <RichTextEditor
                    content={editingSnippet.content}
                    onChange={(content) =>
                      setEditingSnippet({
                        ...editingSnippet,
                        content: content,
                      })
                    }
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-between mt-6 pt-4 border-t">
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  console.log("[LoadFast] Delete button clicked");
                  handleDeleteSnippet();
                }}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
              >
                Delete Snippet
              </button>
              <div className="flex gap-2">
                <button
                  onClick={closeEditModal}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateSnippet}
                  disabled={
                    !isValidTrigger ||
                    !editingSnippet.trigger ||
                    !editingSnippet.content ||
                    !editingSnippet.category ||
                    !editingSnippet.label
                  }
                  className={cn(
                    "px-4 py-2 rounded-lg transition-colors",
                    isValidTrigger &&
                      editingSnippet.trigger &&
                      editingSnippet.content &&
                      editingSnippet.category &&
                      editingSnippet.label
                      ? "bg-blue-500 text-white hover:bg-blue-600"
                      : "bg-gray-300 text-gray-500 cursor-not-allowed"
                  )}
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
