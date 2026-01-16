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
  const { canvas, setCanvas, setSelectedObjects, addObject, currentPageId, pages, setCurrentPage } = useCanvasStore();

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
    
    // Cleanup
    return () => {
      fabricCanvas.off("selection:created", handleSelectionCreated);
      fabricCanvas.off("selection:updated", handleSelectionUpdated);
      fabricCanvas.off("selection:cleared", handleSelectionCleared);
      fabricCanvas.off("object:modified", handleObjectModified);
      fabricCanvas.off("object:added", savePageState);
      fabricCanvas.off("object:removed", savePageState);
      savePageState(); // Save before cleanup
      fabricCanvas.dispose();
      setCanvas(null);
    };
  }, [setCanvas, setSelectedObjects, currentPageId]);
  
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
