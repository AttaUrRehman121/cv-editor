import { create } from "zustand";
import { fabric } from "fabric";
import type { SelectedObject, ToolbarState } from "@/types/canvas";

export interface CanvasPage {
  id: string;
  name: string;
  canvas: fabric.Canvas | null;
  objects: fabric.Object[];
}

interface CanvasStore {
  // Canvas instance (current page)
  canvas: fabric.Canvas | null;
  historyPast: any[];
  historyFuture: any[];
  lastSnapshot?: string;
  
  // Pages management
  pages: CanvasPage[];
  currentPageId: string | null;
  
  // Selected objects
  selectedObjects: SelectedObject[];
  
  // Toolbar state
  toolbarState: ToolbarState;
  
  // Sidebar state
  activeSidebarTab: string | null;
  
  // Actions
  setCanvas: (canvas: fabric.Canvas | null) => void;
  setSelectedObjects: (objects: SelectedObject[]) => void;
  updateToolbarState: (state: Partial<ToolbarState>) => void;
  addObject: (object: fabric.Object) => void;
  removeObject: (object: fabric.Object) => void;
  clearSelection: () => void;
  setActiveSidebarTab: (tab: string | null) => void;
  
  // Page management
  addPage: () => string;
  setCurrentPage: (pageId: string) => void;
  deletePage: (pageId: string) => void;
  renamePage: (pageId: string, name: string) => void;
  pushHistory: (canvas: fabric.Canvas) => void;
  undo: () => void;
  redo: () => void;
  
  // Apply toolbar state to selected objects
  applyToolbarStateToSelection: () => void;
}

export const useCanvasStore = create<CanvasStore>((set, get) => {
  // Initialize with first page
  const initialPageId = `page-${Date.now()}`;
  const initialPage: CanvasPage = {
    id: initialPageId,
    name: "Page 1",
    canvas: null,
    objects: [],
  };

  return {
    canvas: null,
    historyPast: [],
    historyFuture: [],
    lastSnapshot: undefined,
    pages: [initialPage],
    currentPageId: initialPageId,
    selectedObjects: [],
    activeSidebarTab: null,
    toolbarState: {
      fontFamily: "Arial",
      fontSize: 16,
      fontWeight: "normal",
      fontStyle: "normal",
      textDecoration: "none",
      textCase: "none",
      textAlign: "left",
      lineHeight: 1.5,
      fill: "#000000",
      opacity: 1,
      scaleX: 1,
      scaleY: 1,
      canvasWidth: 595,
      canvasHeight: 842,
    },
    
    setCanvas: (canvas) => {
      const state = get();
      const currentPageId = state.currentPageId;
      if (currentPageId) {
        const updatedPages = state.pages.map((page) =>
          page.id === currentPageId ? { ...page, canvas } : page
        );
        set({ canvas, pages: updatedPages });
      } else {
        set({ canvas });
      }
    },
    
    setActiveSidebarTab: (tab) => set({ activeSidebarTab: tab }),
    
    addPage: () => {
      const state = get();
      const newPageId = `page-${Date.now()}`;
      const newPageNumber = state.pages.length + 1;
      const newPage: CanvasPage = {
        id: newPageId,
        name: `Page ${newPageNumber}`,
        canvas: null,
        objects: [],
      };
      set({
        pages: [...state.pages, newPage],
        currentPageId: newPageId,
        canvas: null,
        selectedObjects: [],
      });
      return newPageId;
    },
    
    setCurrentPage: (pageId) => {
      const state = get();
      
      // Save current page state before switching
      if (state.currentPageId && state.canvas && !(state.canvas as any).__isAddingTemplate) {
        try {
          if (state.canvas.getElement() && !(state.canvas as any).isDisposed) {
            const json = state.canvas.toJSON();
            const updatedPages = state.pages.map((p) =>
              p.id === state.currentPageId
                ? { ...p, canvas: state.canvas, objects: json.objects as any[] }
                : p
            );
            state.pages = updatedPages;
          }
        } catch (error) {
          console.warn("Failed to save page state before switching:", error);
        }
      }
      
      const page = state.pages.find((p) => p.id === pageId);
      if (page) {
        set({
          currentPageId: pageId,
          canvas: page.canvas,
          selectedObjects: [],
        });
      }
    },
    
    deletePage: (pageId) => {
      const state = get();
      if (state.pages.length <= 1) {
        // Don't allow deleting the last page
        return;
      }
      const filteredPages = state.pages.filter((p) => p.id !== pageId);
      const newCurrentPageId =
        pageId === state.currentPageId
          ? filteredPages[0].id
          : state.currentPageId;
      const newCurrentPage = filteredPages.find((p) => p.id === newCurrentPageId);
      set({
        pages: filteredPages,
        currentPageId: newCurrentPageId,
        canvas: newCurrentPage?.canvas || null,
        selectedObjects: [],
      });
    },
    
    renamePage: (pageId, name) => {
      const state = get();
      const updatedPages = state.pages.map((page) =>
        page.id === pageId ? { ...page, name } : page
      );
      set({ pages: updatedPages });
    },
  
  setSelectedObjects: (objects) => {
    set({ selectedObjects: objects });
    
    // Update toolbar state based on selected objects
    if (objects.length === 0) {
      // Reset to defaults when nothing is selected
      set({
        toolbarState: {
          fontFamily: "Arial",
          fontSize: 16,
          fontWeight: "normal",
          fontStyle: "normal",
          textDecoration: "none",
          textCase: "none",
          textAlign: "left",
          lineHeight: 1.5,
          fill: "#000000",
          opacity: 1,
          scaleX: 1,
          scaleY: 1,
          canvasWidth: 595,
          canvasHeight: 842,
        },
      });
    } else if (objects.length === 1) {
      // Single selection - sync toolbar with object properties
      const obj = objects[0].fabricObject;
      const newState: Partial<ToolbarState> = {};
      
      if (obj instanceof fabric.Textbox || obj instanceof fabric.Text) {
        newState.fontFamily = obj.fontFamily;
        newState.fontSize = obj.fontSize;
        newState.fontWeight = obj.fontWeight === "bold" ? "bold" : "normal";
        newState.fontStyle = obj.fontStyle === "italic" ? "italic" : "normal";
        newState.textDecoration = (obj as any).underline ? "underline" : (obj as any).linethrough ? "line-through" : "none";
        newState.textAlign = obj.textAlign as "left" | "center" | "right" | "justify";
        newState.lineHeight = (obj as any).lineHeight || 1.5;
        newState.fill = obj.fill as string;
      }
      
      if (obj instanceof fabric.Image) {
        newState.opacity = obj.opacity ?? 1;
        newState.scaleX = obj.scaleX ?? 1;
        newState.scaleY = obj.scaleY ?? 1;
      }
      
      // Common properties
      newState.opacity = obj.opacity ?? 1;
      
      set({ toolbarState: { ...get().toolbarState, ...newState } });
    }
  },

    pushHistory: (canvasInstance) => {
      try {
        if (!canvasInstance || !(canvasInstance as any).toJSON) return;
        const snapshot = canvasInstance.toJSON();
        const snapshotStr = JSON.stringify(snapshot);
        const state = get();
        if (state.lastSnapshot === snapshotStr) return;

        const nextPast = [...state.historyPast, snapshot];
        if (nextPast.length > 50) nextPast.shift();

        set({
          historyPast: nextPast,
          historyFuture: [],
          lastSnapshot: snapshotStr,
        });
      } catch (error) {
        console.warn("Failed to push history:", error);
      }
    },

    undo: () => {
      const state = get();
      const canvas = state.canvas;
      if (!canvas || state.historyPast.length === 0) return;

      const current = canvas.toJSON();
      const previous = state.historyPast[state.historyPast.length - 1];
      const nextPast = state.historyPast.slice(0, -1);
      const nextFuture = [...state.historyFuture, current];

      canvas.loadFromJSON(previous, () => {
        canvas.renderAll();
      });

      set({
        historyPast: nextPast,
        historyFuture: nextFuture,
        lastSnapshot: JSON.stringify(previous),
      });
    },

    redo: () => {
      const state = get();
      const canvas = state.canvas;
      if (!canvas || state.historyFuture.length === 0) return;

      const current = canvas.toJSON();
      const next = state.historyFuture[state.historyFuture.length - 1];
      const nextFuture = state.historyFuture.slice(0, -1);
      const nextPast = [...state.historyPast, current];

      canvas.loadFromJSON(next, () => {
        canvas.renderAll();
      });

      set({
        historyPast: nextPast,
        historyFuture: nextFuture,
        lastSnapshot: JSON.stringify(next),
      });
    },
  
  updateToolbarState: (state) => {
    set({ toolbarState: { ...get().toolbarState, ...state } });
    // Automatically apply to selection
    get().applyToolbarStateToSelection();
  },
  
  addObject: (object) => {
    const canvas = get().canvas;
    if (canvas) {
      canvas.add(object);
      canvas.setActiveObject(object);
      canvas.renderAll();
    }
  },
  
  removeObject: (object) => {
    const canvas = get().canvas;
    if (canvas) {
      canvas.remove(object);
      canvas.renderAll();
    }
  },
  
  clearSelection: () => {
    const canvas = get().canvas;
    if (canvas) {
      canvas.discardActiveObject();
      canvas.renderAll();
    }
    set({ selectedObjects: [] });
  },
  
  applyToolbarStateToSelection: () => {
    const { canvas, selectedObjects, toolbarState } = get();
    if (!canvas || selectedObjects.length === 0) return;
    
    selectedObjects.forEach(({ fabricObject }) => {
      const obj = fabricObject;
      
      // Apply text properties
      if (obj instanceof fabric.Textbox || obj instanceof fabric.Text) {
        if (toolbarState.fontFamily) obj.set("fontFamily", toolbarState.fontFamily);
        if (toolbarState.fontSize) obj.set("fontSize", toolbarState.fontSize);
        if (toolbarState.fontWeight) obj.set("fontWeight", toolbarState.fontWeight);
        if (toolbarState.fontStyle) obj.set("fontStyle", toolbarState.fontStyle);
        if (toolbarState.textDecoration) {
          obj.set("underline", toolbarState.textDecoration === "underline");
          obj.set("linethrough", toolbarState.textDecoration === "line-through");
        }
        if (toolbarState.textAlign) obj.set("textAlign", toolbarState.textAlign);
        if (toolbarState.lineHeight) obj.set("lineHeight", toolbarState.lineHeight);
        if (toolbarState.fill) obj.set("fill", toolbarState.fill);
        
        // Apply text case transformation
        if (toolbarState.textCase && toolbarState.textCase !== "none") {
          const currentText = obj.text || "";
          let transformedText = currentText;
          switch (toolbarState.textCase) {
            case "uppercase":
              transformedText = currentText.toUpperCase();
              break;
            case "lowercase":
              transformedText = currentText.toLowerCase();
              break;
            case "capitalize":
              transformedText = currentText.replace(/\b\w/g, (l) => l.toUpperCase());
              break;
          }
          if (transformedText !== currentText) {
            obj.set("text", transformedText);
          }
        }
      }
      
      // Apply image properties
      if (obj instanceof fabric.Image) {
        if (toolbarState.opacity !== undefined) obj.set("opacity", toolbarState.opacity);
        if (toolbarState.scaleX !== undefined) obj.set("scaleX", toolbarState.scaleX);
        if (toolbarState.scaleY !== undefined) obj.set("scaleY", toolbarState.scaleY);
      }
      
      // Apply common properties
      if (toolbarState.opacity !== undefined) obj.set("opacity", toolbarState.opacity);
    });
    
    canvas.renderAll();
  },
  };
});
