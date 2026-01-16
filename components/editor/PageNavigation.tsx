"use client";

import { useState, useEffect } from "react";
import { useCanvasStore } from "@/store/canvas-store";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Copy, ChevronDown, ChevronUp, Eye, EyeOff, Lock, Unlock, Trash2, Download, ChevronsDown, ChevronsUp } from "lucide-react";

export interface PageMeta {
  id: string;
  locked?: boolean;
  visible?: boolean;
}

export default function PageNavigation() {
  const { pages, currentPageId, setCurrentPage, addPage, deletePage, renamePage } = useCanvasStore();
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [pageMeta, setPageMeta] = useState<Record<string, PageMeta>>({});
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Update canvas container padding when collapsed/expanded
  useEffect(() => {
    const canvasContainer = document.getElementById("canvas-container");
    if (canvasContainer) {
      if (isCollapsed) {
        canvasContainer.style.paddingBottom = "60px";
        canvasContainer.style.paddingTop = "64px"; // Keep same top padding
      } else {
        canvasContainer.style.paddingBottom = "300px";
        canvasContainer.style.paddingTop = "64px"; // Keep same top padding
      }
    }
  }, [isCollapsed]);

  // Initialize page metadata - only add metadata for new pages
  useEffect(() => {
    const pageIds = pages.map((p) => p.id);
    setPageMeta((prevMeta) => {
      const updatedMeta = { ...prevMeta };
      let hasChanges = false;

      pageIds.forEach((pageId) => {
        if (!updatedMeta[pageId]) {
          updatedMeta[pageId] = {
            id: pageId,
            locked: false,
            visible: true,
          };
          hasChanges = true;
        }
      });

      // Remove metadata for deleted pages
      Object.keys(updatedMeta).forEach((metaId) => {
        if (!pageIds.includes(metaId)) {
          delete updatedMeta[metaId];
          hasChanges = true;
        }
      });

      // Only update if there are actual changes
      return hasChanges ? updatedMeta : prevMeta;
    });
  }, [pages.length, pages.map((p) => p.id).sort().join(",")]);

  const currentPage = pages.find((p) => p.id === currentPageId);

  const handleAddPage = () => {
    addPage();
  };

  const handleDeletePage = (pageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (pages.length > 1) {
      deletePage(pageId);
      const newMeta = { ...pageMeta };
      delete newMeta[pageId];
      setPageMeta(newMeta);
    }
  };

  const handleRenameStart = (pageId: string, currentName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPageId(pageId);
    setEditName(currentName);
  };

  const handleRenameSave = (pageId: string) => {
    if (editName.trim()) {
      renamePage(pageId, editName.trim());
    }
    setEditingPageId(null);
    setEditName("");
  };

  const handleDuplicatePage = (pageId: string, e?: React.MouseEvent) => {
    if (e && typeof e.stopPropagation === "function") {
      e.stopPropagation();
    }
    const page = pages.find((p) => p.id === pageId);
    if (page && page.objects && page.objects.length > 0) {
      const newPageId = addPage();
      setTimeout(() => {
        const state = useCanvasStore.getState();
        const updatedPages = state.pages.map((p) =>
          p.id === newPageId ? { ...p, objects: [...page.objects] } : p
        );
        useCanvasStore.setState({ pages: updatedPages });
        setCurrentPage(newPageId);
      }, 100);
    } else {
      addPage();
    }
  };

  const handleMovePage = (pageId: string, direction: "up" | "down", e: React.MouseEvent) => {
    e.stopPropagation();
    const currentIndex = pages.findIndex((p) => p.id === pageId);
    if (
      (direction === "up" && currentIndex > 0) ||
      (direction === "down" && currentIndex < pages.length - 1)
    ) {
      const newIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
      const state = useCanvasStore.getState();
      const reorderedPages = [...state.pages];
      const [movedPage] = reorderedPages.splice(currentIndex, 1);
      reorderedPages.splice(newIndex, 0, movedPage);
      useCanvasStore.setState({ pages: reorderedPages });
    }
  };

  const handleToggleLock = (pageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPageMeta((prev) => ({
      ...prev,
      [pageId]: { ...prev[pageId], locked: !prev[pageId]?.locked },
    }));
  };

  const handleToggleVisibility = (pageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPageMeta((prev) => ({
      ...prev,
      [pageId]: { ...prev[pageId], visible: !prev[pageId]?.visible },
    }));
  };

  const handleExportPage = (pageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    // TODO: Implement export functionality
    console.log("Export page:", pageId);
  };

  return (
    <div className="absolute bottom-0 left-0 right-0 bg-white border-t-2 border-[#6366f1] z-20 shadow-lg">
      {/* Current Page Info Bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-[#e5e5e5]">
        <div className="flex items-center gap-4">
          {editingPageId === currentPageId ? (
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={() => handleRenameSave(currentPageId!)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleRenameSave(currentPageId!);
                } else if (e.key === "Escape") {
                  setEditingPageId(null);
                  setEditName("");
                }
              }}
              className="px-2 py-1 text-sm font-semibold bg-white border border-[#6366f1] rounded focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
              autoFocus
            />
          ) : (
            <h3
              className="text-sm font-semibold text-[#1a1a1a] cursor-pointer hover:text-[#6366f1]"
              onDoubleClick={(e) => currentPage && handleRenameStart(currentPage.id, currentPage.name, e)}
            >
              {currentPage?.name || "Page 1"} - A4
            </h3>
          )}
        </div>

        {/* Page Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => currentPage && handleMovePage(currentPage.id, "up", e)}
            className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
            title="Move up"
          >
            <ChevronUp className="h-4 w-4 text-[#6b7280]" />
          </button>
          <button
            onClick={(e) => currentPage && handleMovePage(currentPage.id, "down", e)}
            className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
            title="Move down"
          >
            <ChevronDown className="h-4 w-4 text-[#6b7280]" />
          </button>
          <div className="w-px h-6 bg-[#e5e5e5] mx-1" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="p-2 hover:bg-[#f3f4f6] rounded transition-colors flex items-center gap-1"
                title="Add page"
              >
                <Plus className="h-4 w-4 text-[#6b7280]" />
                <ChevronDown className="h-3 w-3 text-[#6b7280]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={handleAddPage}>
                <Plus className="h-4 w-4 mr-2" />
                Add blank page
              </DropdownMenuItem>
              {currentPage && (
                <DropdownMenuItem onClick={() => handleDuplicatePage(currentPage.id)}>
                  <Copy className="h-4 w-4 mr-2" />
                  Duplicate current page
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            onClick={(e) => currentPage && handleToggleVisibility(currentPage.id, e)}
            className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
            title={pageMeta[currentPageId || ""]?.visible ? "Hide page" : "Show page"}
          >
            {pageMeta[currentPageId || ""]?.visible !== false ? (
              <Eye className="h-4 w-4 text-[#6b7280]" />
            ) : (
              <EyeOff className="h-4 w-4 text-[#9ca3af]" />
            )}
          </button>
          <button
            onClick={(e) => currentPage && handleToggleLock(currentPage.id, e)}
            className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
            title={pageMeta[currentPageId || ""]?.locked ? "Unlock page" : "Lock page"}
          >
            {pageMeta[currentPageId || ""]?.locked ? (
              <Lock className="h-4 w-4 text-[#6366f1]" />
            ) : (
              <Unlock className="h-4 w-4 text-[#6b7280]" />
            )}
          </button>
          <button
            onClick={(e) => currentPage && handleDuplicatePage(currentPage.id, e)}
            className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
            title="Duplicate page"
          >
            <Copy className="h-4 w-4 text-[#6b7280]" />
          </button>
          {pages.length > 1 && (
            <button
              onClick={(e) => currentPage && handleDeletePage(currentPage.id, e)}
              className="p-2 hover:bg-red-50 hover:text-red-600 rounded transition-colors"
              title="Delete page"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={(e) => currentPage && handleExportPage(currentPage.id, e)}
            className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
            title="Export page"
          >
            <Download className="h-4 w-4 text-[#6b7280]" />
          </button>
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
            title={isCollapsed ? "Expand page panel" : "Collapse page panel"}
          >
            {isCollapsed ? (
              <ChevronsUp className="h-4 w-4 text-[#6b7280]" />
            ) : (
              <ChevronsDown className="h-4 w-4 text-[#6b7280]" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Page Preview Area */}
      <div className={`transition-all duration-300 overflow-hidden ${
        isCollapsed ? "max-h-0 opacity-0" : "max-h-[240px] opacity-100"
      }`}>
        <div className="px-6 py-4 bg-[#f9fafb]">
        <div className="text-xs text-[#9ca3af] mb-2 text-center">Blank page</div>
        
        {/* Page Thumbnails - Horizontal Scroll */}
        <div className="flex items-center gap-3 overflow-x-auto pb-2">
          {pages.map((page) => {
            const meta = pageMeta[page.id] || { id: page.id, locked: false, visible: true };
            const isActive = page.id === currentPageId;
            const hasContent = page.objects && page.objects.length > 0;

            return (
              <div
                key={page.id}
                onClick={() => !meta.locked && setCurrentPage(page.id)}
                className={`flex-shrink-0 w-32 h-40 bg-white rounded border-2 cursor-pointer transition-all ${
                  isActive
                    ? "border-[#6366f1] shadow-md"
                    : "border-[#e5e5e5] hover:border-[#d1d5db]"
                } ${!meta.visible ? "opacity-50" : ""}`}
                style={{
                  aspectRatio: "595/842", // A4 ratio
                }}
              >
                {hasContent ? (
                  <div className="w-full h-full p-2 flex items-center justify-center text-[8px] text-[#9ca3af]">
                    <div className="text-center">
                      <div className="mb-1">📄</div>
                      <div>{page.name}</div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[8px] text-[#d1d5db]">
                    {page.name}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </div>
    </div>
  );
}
