"use client";

import { useEffect, useRef, useState } from "react";
import { fabric } from "fabric";
import { useCanvasStore } from "@/store/canvas-store";
import { parsePdfToCanvas } from "@/lib/utils/pdf-parser";
import { mergeNearbyTextItems, createFabricTextboxesFromMerged } from "@/lib/utils/text-merger";
import { renderLottieToDataUrl } from "@/lib/utils/lottie-render";
import type { SelectedObject } from "@/types/canvas";

export default function CanvasComponent() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const isSwitchingPageRef = useRef(false);
  const { canvas, setCanvas, setSelectedObjects, addObject, currentPageId, pages, setCurrentPage, pushHistory, undo, redo } = useCanvasStore();

  // Helper function to check if canvas is valid
  const isCanvasValid = (canvasInstance: fabric.Canvas | null): boolean => {
    if (!canvasInstance) return false;
    try {
      return !!(canvasInstance.getElement() && !(canvasInstance as any).isDisposed);
    } catch {
      return false;
    }
  };

  useEffect(() => {
    if (!canvasRef.current) return;

    // Initialize Fabric.js canvas
    const fabricCanvas = new fabric.Canvas(canvasRef.current, {
      width: 595, // A4 width at 72 DPI
      height: 842, // A4 height at 72 DPI
      backgroundColor: "white",
      selection: true,
      preserveObjectStacking: true,
      // Enable dragging
      moveCursor: "move",
      defaultCursor: "default",
      // Custom selection styling - Canva purple
      selectionColor: "rgba(99, 102, 241, 0.2)", // Canva purple selection border
      selectionLineWidth: 2,
      selectionBorderColor: "#6366f1", // Canva purple border
      // Custom controls styling
      borderColor: "#6366f1", // Canva purple for text
      cornerColor: "#ffffff",
      cornerStrokeColor: "#6366f1",
      cornerSize: 8,
      cornerStyle: "circle",
      transparentCorners: false,
      rotatingPointOffset: 40,
    });
    
    // Customize selection based on object type
    const customizeSelection = (activeObject: fabric.Object) => {
      if (activeObject instanceof fabric.Textbox || activeObject instanceof fabric.Text) {
        // Canva purple selection for text
        fabricCanvas.selectionColor = "rgba(99, 102, 241, 0.2)";
        fabricCanvas.selectionBorderColor = "#6366f1";
        activeObject.set({
          borderColor: "#6366f1",
          cornerStrokeColor: "#6366f1",
          // Lock vertical scaling for text
          lockScalingY: true,
          lockScalingFlip: true,
        });
      } else {
        // Canva purple selection for shapes/images
        fabricCanvas.selectionColor = "rgba(99, 102, 241, 0.2)";
        fabricCanvas.selectionBorderColor = "#6366f1";
        activeObject.set({
          borderColor: "#6366f1",
          cornerStrokeColor: "#6366f1",
        });
      }
      fabricCanvas.renderAll();
    };

    // Set canvas in store
    setCanvas(fabricCanvas);

    // Event handlers
    const handleSelectionCreated = (e: fabric.IEvent) => {
      const activeObjects = fabricCanvas.getActiveObjects();
      if (activeObjects.length > 0) {
        customizeSelection(activeObjects[0]);
      }
      const selected: SelectedObject[] = activeObjects.map((obj, index) => ({
        id: obj.name || `obj-${Date.now()}-${index}`,
        type: obj.type as "text" | "image" | "shape" | "group",
        fabricObject: obj,
      }));
      setSelectedObjects(selected);
    };

    const handleSelectionUpdated = (e: fabric.IEvent) => {
      const activeObjects = fabricCanvas.getActiveObjects();
      if (activeObjects.length > 0) {
        customizeSelection(activeObjects[0]);
      }
      const selected: SelectedObject[] = activeObjects.map((obj, index) => ({
        id: obj.name || `obj-${Date.now()}-${index}`,
        type: obj.type as "text" | "image" | "shape" | "group",
        fabricObject: obj,
      }));
      setSelectedObjects(selected);
    };

    const handleSelectionCleared = () => {
      setSelectedObjects([]);
    };

    const handleObjectModified = () => {
      const activeObjects = fabricCanvas.getActiveObjects();
      if (activeObjects.length > 0) {
        const selected: SelectedObject[] = activeObjects.map((obj, index) => ({
          id: obj.name || `obj-${Date.now()}-${index}`,
          type: obj.type as "text" | "image" | "shape" | "group",
          fabricObject: obj,
        }));
        setSelectedObjects(selected);
      }
    };

    // Constrain objects to stay within canvas bounds
    const constrainObjectBounds = (e: fabric.IEvent) => {
      const obj = e.target as fabric.Object;
      if (!obj) return;
      if ((obj as any).locked) return;

      const canvasWidth = fabricCanvas.getWidth();
      const canvasHeight = fabricCanvas.getHeight();
      const objWidth = obj.getScaledWidth() || 0;
      const objHeight = obj.getScaledHeight() || 0;
      
      // Get current position
      let left = obj.left || 0;
      let top = obj.top || 0;
      
      // Constrain position to keep object within canvas
      left = Math.max(0, Math.min(left, canvasWidth - objWidth));
      top = Math.max(0, Math.min(top, canvasHeight - objHeight));
      
      // Constrain size to not exceed canvas
      const maxWidth = canvasWidth - left;
      const maxHeight = canvasHeight - top;
      
      if (objWidth > maxWidth) {
        const scaleX = maxWidth / (obj.width || 1);
        obj.set("scaleX", scaleX);
      }
      
      if (objHeight > maxHeight) {
        const scaleY = maxHeight / (obj.height || 1);
        obj.set("scaleY", scaleY);
      }
      
      obj.set({ left, top });
      fabricCanvas.renderAll();
    };

    // Constrain text objects - prevent height stretching and limit width
    const constrainTextObject = (e: fabric.IEvent) => {
      const obj = e.target;
      if (!(obj instanceof fabric.Textbox || obj instanceof fabric.Text)) return;
      if ((obj as any).locked) return;

      const canvasWidth = fabricCanvas.getWidth();
      const canvasHeight = fabricCanvas.getHeight();
      const objWidth = obj.getScaledWidth() || 0;
      const objHeight = obj.getScaledHeight() || 0;
      
      // Get current position
      let left = obj.left || 0;
      let top = obj.top || 0;
      
      // Constrain position
      left = Math.max(0, Math.min(left, canvasWidth - objWidth));
      top = Math.max(0, Math.min(top, canvasHeight - objHeight));
      
      // Constrain width to not exceed canvas
      const maxWidth = canvasWidth - left;
      if (objWidth > maxWidth) {
        const scaleX = maxWidth / (obj.width || 1);
        obj.set("scaleX", scaleX);
      }
      
      // Ensure height scaling is locked (should already be set, but enforce it)
      if (obj.scaleY !== 1) {
        obj.set("scaleY", 1);
      }
      
      obj.set({ left, top });
      fabricCanvas.renderAll();
    };

    // Register event listeners
    fabricCanvas.on("selection:created", handleSelectionCreated);
    fabricCanvas.on("selection:updated", handleSelectionUpdated);
    fabricCanvas.on("selection:cleared", handleSelectionCleared);
    fabricCanvas.on("object:modified", handleObjectModified);
    fabricCanvas.on("object:moving", constrainObjectBounds);
    fabricCanvas.on("object:scaling", (e) => {
      const obj = e.target;
      if (obj instanceof fabric.Textbox || obj instanceof fabric.Text) {
        constrainTextObject(e);
      } else {
        constrainObjectBounds(e);
      }
    });

    // Save page state on changes
    const savePageState = () => {
      // Skip saving if we're currently adding a template or switching pages (prevents infinite loops)
      if ((fabricCanvas as any).__isAddingTemplate || isSwitchingPageRef.current) return;
      
      if (currentPageId && fabricCanvas) {
        try {
          // Check if canvas is still valid
          if (!fabricCanvas.getElement() || (fabricCanvas as any).isDisposed) {
            return;
          }
          // Push to history before saving state
          pushHistory(fabricCanvas);
          const json = fabricCanvas.toJSON();
          const state = useCanvasStore.getState();
          const updatedPages = state.pages.map((page) =>
            page.id === currentPageId
              ? { ...page, canvas: fabricCanvas, objects: json.objects as any[] }
              : page
          );
          useCanvasStore.setState({ pages: updatedPages });
        } catch (error) {
          console.warn("Failed to save page state:", error);
        }
      }
    };
    
    // Auto-save on object changes
    fabricCanvas.on("object:added", savePageState);
    fabricCanvas.on("object:removed", savePageState);
    fabricCanvas.on("object:modified", savePageState);

    // Initial history snapshot
    pushHistory(fabricCanvas);

    // Text changed (for auto-bullet on Enter)
    const handleTextChanged = (opt: fabric.IEvent<KeyboardEvent>) => {
      const target = opt.target;
      const evt = opt.e as KeyboardEvent | undefined;
      if (!target || !(target instanceof fabric.Textbox) || !evt || evt.key !== "Enter") return;

      // Prevent double-processing when we programmatically set text
      if ((target as any).__suppressAutoBullet) return;

      const selectionStart = (target as any).selectionStart ?? (target.text?.length ?? 0);
      const text = target.text || "";

      // Get previous line text to replicate prefix
      const before = text.slice(0, selectionStart);
      const lineStart = before.lastIndexOf("\n") + 1;
      const prevLine = before.slice(lineStart);

      const prefixMatch = prevLine.match(/^\s*(• |○ |- |\d+\. )/);
      if (!prefixMatch) return;

      let prefix = prefixMatch[0];
      // Increment numbering if it's a numbered list
      const numMatch = prefix.match(/\d+/);
      if (numMatch) {
        const nextNum = Number(numMatch[0]) + 1;
        prefix = prefix.replace(/\d+/, String(nextNum));
      }
      const newText = text.slice(0, selectionStart) + prefix + text.slice(selectionStart);

      (target as any).__suppressAutoBullet = true;
      target.set("text", newText);
      (target as any).selectionStart = (target as any).selectionEnd = selectionStart + prefix.length;
      (target as any).__suppressAutoBullet = false;
      fabricCanvas.requestRenderAll();
    };
    fabricCanvas.on("text:changed", handleTextChanged);

    // Zoom with Ctrl/Cmd + mouse wheel
    const handleMouseWheel = (opt: fabric.IEvent<WheelEvent>) => {
      const evt = opt.e;
      if (!evt) return;
      if (!(evt.ctrlKey || evt.metaKey)) return;

      evt.preventDefault();
      evt.stopPropagation();

      const currentZoom = fabricCanvas.getZoom() || 1;
      const zoomFactor = Math.pow(0.999, evt.deltaY);
      let nextZoom = currentZoom * zoomFactor;
      nextZoom = Math.max(0.3, Math.min(nextZoom, 3));

      const point = new fabric.Point(evt.offsetX, evt.offsetY);
      fabricCanvas.zoomToPoint(point, nextZoom);
      fabricCanvas.requestRenderAll();
    };
    fabricCanvas.on("mouse:wheel", handleMouseWheel);
    
    // Cleanup
    return () => {
      fabricCanvas.off("selection:created", handleSelectionCreated);
      fabricCanvas.off("selection:updated", handleSelectionUpdated);
      fabricCanvas.off("selection:cleared", handleSelectionCleared);
      fabricCanvas.off("object:modified", handleObjectModified);
      fabricCanvas.off("object:added", savePageState);
      fabricCanvas.off("object:removed", savePageState);
      fabricCanvas.off("mouse:wheel", handleMouseWheel);
      fabricCanvas.off("text:changed", handleTextChanged);
      savePageState(); // Save before cleanup
      fabricCanvas.dispose();
      setCanvas(null);
    };
  }, [setCanvas, setSelectedObjects, currentPageId, pushHistory]);

  // Keyboard shortcuts for undo/redo and arrow-key nudging
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === "INPUT" ||
          targetEl.tagName === "TEXTAREA" ||
          targetEl.isContentEditable)
      ) {
        // Don't hijack keys while typing in inputs
        return;
      }

      const isMeta = e.metaKey || e.ctrlKey;

      // Undo / Redo
      if (isMeta && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }
      if (isMeta && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }

      // Arrow-key movement (no Ctrl/Cmd so it doesn't conflict with browser shortcuts)
      if (!canvas || !isCanvasValid(canvas)) return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;

      // If active text object is in editing mode, let Fabric handle arrows inside text
      const active = canvas.getActiveObject() as any;
      if (active && (active.isEditing || active.isEditingText)) return;

      const step = e.shiftKey ? 10 : 1;
      const activeObjects = canvas.getActiveObjects();
      if (!activeObjects.length) return;

      e.preventDefault();

      const canvasWidth = canvas.getWidth();
      const canvasHeight = canvas.getHeight();

      activeObjects.forEach((obj) => {
        if ((obj as any).locked) return;
        let left = obj.left || 0;
        let top = obj.top || 0;

        if (e.key === "ArrowLeft") left -= step;
        if (e.key === "ArrowRight") left += step;
        if (e.key === "ArrowUp") top -= step;
        if (e.key === "ArrowDown") top += step;

        const objWidth = obj.getScaledWidth() || 0;
        const objHeight = obj.getScaledHeight() || 0;
        const maxLeft = canvasWidth - objWidth;
        const maxTop = canvasHeight - objHeight;

        obj.set({
          left: Math.max(0, Math.min(left, maxLeft)),
          top: Math.max(0, Math.min(top, maxTop)),
        });
        obj.setCoords();
      });

      canvas.requestRenderAll();
      pushHistory(canvas);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [undo, redo, canvas, pushHistory]);
  
  // Handle page switching - load page content
  useEffect(() => {
    if (!canvas || !currentPageId) return;
    
    // Check if canvas is still valid and not disposed
    if (!isCanvasValid(canvas)) return;
    
    const currentPage = pages.find((p) => p.id === currentPageId);
    if (!currentPage) return;
    
    // Set flag to prevent savePageState from running during page switch
    isSwitchingPageRef.current = true;
    
    try {
      if (currentPage.objects && currentPage.objects.length > 0) {
        // Load page content
        const json = { objects: currentPage.objects };
        canvas.loadFromJSON(json, () => {
          try {
            if (isCanvasValid(canvas)) {
              canvas.renderAll();
            }
          } catch (error) {
            console.warn("Failed to render canvas after loading:", error);
          } finally {
            // Clear flag after loading completes
            setTimeout(() => {
              isSwitchingPageRef.current = false;
            }, 100);
          }
        });
      } else {
        // New page - clear canvas
        if (isCanvasValid(canvas)) {
          canvas.clear();
          canvas.backgroundColor = "white";
          canvas.renderAll();
        }
        // Clear flag after clearing
        setTimeout(() => {
          isSwitchingPageRef.current = false;
        }, 100);
      }
    } catch (error) {
      console.warn("Failed to load page content:", error);
      isSwitchingPageRef.current = false;
    }
  }, [currentPageId, canvas]);

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    
    // Handle file drops (PDF)
    const file = event.dataTransfer.files?.[0];
    if (file && file.type === "application/pdf" && isCanvasValid(canvas)) {
      setIsLoading(true);
      try {
        const textItems = await parsePdfToCanvas(file);
        const mergedItems = mergeNearbyTextItems(textItems);
        const textboxes = createFabricTextboxesFromMerged(mergedItems);
        
        if (isCanvasValid(canvas)) {
          textboxes.forEach((textbox) => {
            canvas!.add(textbox);
          });
          canvas!.renderAll();
        }
      } catch (error: any) {
        console.error("Error parsing PDF:", error);
        const errorMessage = error?.message || "Failed to parse PDF. Please try again.";
        alert(errorMessage);
      } finally {
        setIsLoading(false);
      }
      return;
    }
    
    // Handle drag and drop from sidebar
    const data = event.dataTransfer.getData("text/plain");
    if (!data || !isCanvasValid(canvas)) return;
    
    try {
      const itemData = JSON.parse(data);
      const rect = canvas!.getElement().getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      
      if (itemData.type === "text") {
        const textbox = new fabric.Textbox(itemData.text, {
          left: x,
          top: y,
          width: 200,
          fontSize: itemData.fontSize,
          fontFamily: "Arial",
          fill: "#000000",
          editable: true,
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
          borderColor: "#6366f1",
          cornerStrokeColor: "#6366f1",
        });
        canvas.add(textbox);
        canvas.setActiveObject(textbox);
        canvas.renderAll();
      } else if (itemData.type === "shape") {
        const shapeColor = itemData.color || "#6366f1";
        let shape: fabric.Object;
        switch (itemData.shapeType) {
          case "rect":
            shape = new fabric.Rect({
              left: x,
              top: y,
              width: 100,
              height: 100,
              fill: shapeColor,
              selectable: true,
              evented: true,
              hasControls: true,
              hasBorders: true,
              lockMovementX: false,
              lockMovementY: false,
              borderColor: shapeColor,
              cornerStrokeColor: shapeColor,
            });
            break;
          case "circle":
            shape = new fabric.Circle({
              left: x,
              top: y,
              radius: 50,
              fill: shapeColor,
              selectable: true,
              evented: true,
              hasControls: true,
              hasBorders: true,
              lockMovementX: false,
              lockMovementY: false,
              borderColor: shapeColor,
              cornerStrokeColor: shapeColor,
            });
            break;
          case "line":
            shape = new fabric.Line([x, y, x + 150, y], {
              stroke: shapeColor,
              strokeWidth: 2,
              selectable: true,
              evented: true,
              hasControls: true,
              hasBorders: true,
              lockMovementX: false,
              lockMovementY: false,
              borderColor: shapeColor,
              cornerStrokeColor: shapeColor,
            });
            break;
          default:
            return;
        }
        canvas.add(shape);
        canvas.setActiveObject(shape);
        canvas.renderAll();
      } else if (itemData.type === "svg") {
        // Try loading SVG, fallback to image if SVG fails
        fabric.loadSVGFromURL(
          itemData.url,
          (objects, options) => {
            try {
              const svg = fabric.util.groupSVGElements(objects, options);
              svg.set({
                left: x,
                top: y,
                selectable: true,
                evented: true,
                hasControls: true,
                hasBorders: true,
                borderColor: "#6366f1",
                cornerStrokeColor: "#6366f1",
              });
              if (itemData.width && itemData.height) {
                svg.scaleToWidth(itemData.width);
              }
              canvas.add(svg);
              canvas.setActiveObject(svg);
              canvas.renderAll();
            } catch (error) {
              console.error("Error grouping SVG:", error);
              // Fallback to image
              fabric.Image.fromURL(itemData.url, (img) => {
                img.set({
                  left: x,
                  top: y,
                  selectable: true,
                  evented: true,
                  hasControls: true,
                  hasBorders: true,
                  borderColor: svgColor,
                  cornerStrokeColor: svgColor,
                });
                if (itemData.width) {
                  img.scaleToWidth(itemData.width);
                }
                canvas.add(img);
                canvas.setActiveObject(img);
                canvas.renderAll();
              });
            }
          },
          undefined, // reviver
          { crossOrigin: "anonymous" } // options for CORS
        );
      } else if (itemData.type === "image") {
        fabric.Image.fromURL(itemData.url, (img) => {
          img.set({
            left: x,
            top: y,
            selectable: true,
            evented: true,
            hasControls: true,
            hasBorders: true,
            borderColor: "#6366f1",
            cornerStrokeColor: "#6366f1",
          });
          if (itemData.width) {
            img.scaleToWidth(itemData.width);
          }
          canvas.add(img);
          canvas.setActiveObject(img);
          canvas.renderAll();
        });
      } else if (itemData.type === "lottie") {
        const dataUrl = await renderLottieToDataUrl(
          itemData.url,
          itemData.width || 200,
          itemData.height || 200
        );
        fabric.Image.fromURL(dataUrl, (img) => {
          img.set({
            left: x,
            top: y,
            selectable: true,
            evented: true,
            hasControls: true,
            hasBorders: true,
            borderColor: "#6366f1",
            cornerStrokeColor: "#6366f1",
          });
          canvas.add(img);
          canvas.setActiveObject(img);
          canvas.renderAll();
        });
      }
    } catch (error) {
      console.error("Error handling drop:", error);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  return (
    <div
      className="flex h-full w-full items-center justify-center bg-[#f5f5f5] px-12 py-8"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <div className="relative">
        <canvas ref={canvasRef} className="shadow-2xl rounded-sm" />
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-90 rounded-sm pointer-events-none">
            <div className="text-lg font-medium text-gray-700">Loading PDF...</div>
          </div>
        )}
      </div>
    </div>
  );
}
