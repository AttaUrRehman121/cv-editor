"use client";

import { useState, useEffect } from "react";
import { X, ArrowLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { renderPdfPageToImage, parsePdfPageToText, parsePdfPageToShapes, parsePdfPageToImages, type PDFMetadata } from "@/lib/utils/pdf-parser";
import { mergeNearbyTextItems, createFabricTextboxesFromMerged } from "@/lib/utils/text-merger";
import { createFabricObjectsFromShapes } from "@/lib/utils/shape-converter";
import { fabric } from "fabric";
import { useCanvasStore } from "@/store/canvas-store";

interface PdfViewerModalProps {
  pdf: PDFMetadata;
  isOpen: boolean;
  onClose: () => void;
}

export default function PdfViewerModal({ pdf, isOpen, onClose }: PdfViewerModalProps) {
  const { canvas, addObject, addPage, setCurrentPage } = useCanvasStore();
  const [pageThumbnails, setPageThumbnails] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (isOpen && pdf) {
      loadThumbnails();
    }
  }, [isOpen, pdf]);

  const loadThumbnails = async () => {
    setLoading(true);
    try {
      // Re-read the file to get a fresh ArrayBuffer each time
      // This avoids issues with detached ArrayBuffers
      let arrayBuffer: ArrayBuffer;
      try {
        arrayBuffer = await pdf.file.arrayBuffer();
        if (!arrayBuffer || arrayBuffer.byteLength === 0) {
          throw new Error("Failed to read PDF file");
        }
      } catch (readError: any) {
        console.error("Failed to read PDF file:", readError);
        throw new Error(`Failed to read PDF file: ${readError.message || "Unknown error"}`);
      }

      const thumbnails: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        try {
          console.log(`Rendering page ${i} of ${pdf.numPages}...`);
          const thumbnail = await renderPdfPageToImage(arrayBuffer, i, 1.0);
          console.log(`Successfully rendered page ${i}`);
          thumbnails.push(thumbnail);
        } catch (pageError: any) {
          console.error(`Failed to load page ${i}:`, pageError);
          console.error(`Error details:`, {
            message: pageError?.message,
            name: pageError?.name,
            stack: pageError?.stack,
          });
          // Add a placeholder or continue with other pages
          thumbnails.push(""); // Empty string as placeholder
        }
        // Small delay to avoid overwhelming the worker
        if (i < pdf.numPages) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }
      setPageThumbnails(thumbnails);
    } catch (error: any) {
      console.error("Failed to load PDF thumbnails:", error);
      console.error("Error details:", {
        message: error?.message,
        name: error?.name,
        stack: error?.stack,
      });
      const errorMessage = error?.message || "Failed to load PDF pages. Please try again.";
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const togglePageSelection = (pageNum: number) => {
    setSelectedPages((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(pageNum)) {
        newSet.delete(pageNum);
      } else {
        newSet.add(pageNum);
      }
      return newSet;
    });
  };

  // Helper function to process and add a PDF page to a canvas
  const processPdfPageToCanvas = async (
    targetCanvas: fabric.Canvas,
    arrayBuffer: ArrayBuffer,
    pageNum: number
  ) => {
    // Extract all elements from PDF page
    const [textItems, shapeItems, imageItems] = await Promise.all([
      parsePdfPageToText(arrayBuffer, pageNum),
      parsePdfPageToShapes(arrayBuffer, pageNum),
      parsePdfPageToImages(arrayBuffer, pageNum),
    ]);
    
    // Get PDF page dimensions for scaling
    const tempImageDataUrl = await renderPdfPageToImage(arrayBuffer, pageNum, 1.0);
    let pdfPageWidth = 612; // Default US Letter width in points
    let pdfPageHeight = 792; // Default US Letter height in points
    
    await new Promise<void>((resolve) => {
      fabric.Image.fromURL(tempImageDataUrl, (tempImg: any) => {
        pdfPageWidth = tempImg.width || pdfPageWidth;
        pdfPageHeight = tempImg.height || pdfPageHeight;
        resolve();
      });
    });
    
    const canvasWidth = targetCanvas.getWidth();
    const canvasHeight = targetCanvas.getHeight();
    
    // Calculate scale to fit PDF page on canvas (with 5% margin)
    const scaleX = (canvasWidth * 0.95) / pdfPageWidth;
    const scaleY = (canvasHeight * 0.95) / pdfPageHeight;
    const scale = Math.min(scaleX, scaleY);
    
    // Calculate offset to center the content
    const scaledWidth = pdfPageWidth * scale;
    const scaledHeight = pdfPageHeight * scale;
    const offsetX = (canvasWidth - scaledWidth) / 2;
    const offsetY = (canvasHeight - scaledHeight) / 2;
    
    // Add shapes first (background elements)
    if (shapeItems.length > 0) {
      const fabricShapes = createFabricObjectsFromShapes(
        shapeItems,
        scale,
        scale,
        offsetX,
        offsetY
      );
      
      fabricShapes.forEach((shape) => {
        // Ensure shapes stay within canvas bounds
        const shapeLeft = shape.left || 0;
        const shapeTop = shape.top || 0;
        const shapeWidth = shape.getScaledWidth() || 0;
        const shapeHeight = shape.getScaledHeight() || 0;
        
        const constrainedLeft = Math.max(0, Math.min(shapeLeft, canvasWidth - shapeWidth));
        const constrainedTop = Math.max(0, Math.min(shapeTop, canvasHeight - shapeHeight));
        
        shape.set({
          left: constrainedLeft,
          top: constrainedTop,
        });
        
        targetCanvas.add(shape);
      });
    }
    
    // Add images
    if (imageItems.length > 0) {
      for (const imageItem of imageItems) {
        await new Promise<void>((resolve) => {
          fabric.Image.fromURL(imageItem.dataUrl, (img: any) => {
            const imgLeft = imageItem.x * scale + offsetX;
            const imgTop = imageItem.y * scale + offsetY;
            const imgWidth = imageItem.width * scale;
            const imgHeight = imageItem.height * scale;
            
            // Ensure images stay within canvas bounds
            const constrainedLeft = Math.max(0, Math.min(imgLeft, canvasWidth - imgWidth));
            const constrainedTop = Math.max(0, Math.min(imgTop, canvasHeight - imgHeight));
            
            img.set({
              left: constrainedLeft,
              top: constrainedTop,
              scaleX: imgWidth / (img.width || 1),
              scaleY: imgHeight / (img.height || 1),
              selectable: true,
              evented: true,
              hasControls: true,
              hasBorders: true,
              lockMovementX: false,
              lockMovementY: false,
              borderColor: "#6366f1",
              cornerStrokeColor: "#6366f1",
            });
            
            targetCanvas.add(img);
            resolve();
          });
        });
      }
    }
    
    // Add text last (foreground elements)
    if (textItems.length > 0) {
      // Merge nearby text items and create editable textboxes
      const mergedItems = mergeNearbyTextItems(textItems);
      const textboxes = createFabricTextboxesFromMerged(mergedItems);
      
      textboxes.forEach((textbox) => {
        // Scale text positions
        const scaledLeft = (textbox.left || 0) * scale + offsetX;
        const scaledTop = (textbox.top || 0) * scale + offsetY;
        const scaledWidth = (textbox.width || 200) * scale;
        const scaledFontSize = (textbox.fontSize || 12) * scale;
        
        // Ensure text doesn't go outside canvas bounds
        const constrainedLeft = Math.max(10, Math.min(scaledLeft, canvasWidth - scaledWidth - 10));
        const constrainedTop = Math.max(10, Math.min(scaledTop, canvasHeight - 50));
        
        // Constrain width to fit within canvas
        const maxWidth = canvasWidth - constrainedLeft - 20;
        const constrainedWidth = Math.min(scaledWidth, maxWidth);
        
        textbox.set({
          left: constrainedLeft,
          top: constrainedTop,
          width: constrainedWidth,
          fontSize: scaledFontSize,
          backgroundColor: "transparent",
          textBackgroundColor: "",
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
          // Lock vertical scaling - only allow width adjustment
          lockScalingY: true,
          lockScalingFlip: true,
          borderColor: "#6366f1",
          cornerStrokeColor: "#6366f1",
          editable: true,
          splitByGrapheme: true,
        });
        
        targetCanvas.add(textbox);
      });
    }
    
    targetCanvas.renderAll();
  };

  // New helper: embed PDF page as a background image with editable text overlay,
  // using white rectangles to cover the original image text so there is no double text.
  const embedPdfPageAsImageWithEditableText = async (
    targetCanvas: fabric.Canvas,
    arrayBuffer: ArrayBuffer,
    pageNum: number
  ) => {
    // Render page to image
    const dataUrl = await renderPdfPageToImage(arrayBuffer, pageNum, 1.0);

    // Load image into Fabric
    const pageImage: any = await new Promise((resolve) => {
      fabric.Image.fromURL(dataUrl, (img: any) => {
        resolve(img);
      });
    });

    let pdfPageWidth = pageImage.width || 612;
    let pdfPageHeight = pageImage.height || 792;

    const canvasWidth = targetCanvas.getWidth();
    const canvasHeight = targetCanvas.getHeight();

    // Calculate scale to fit PDF page on canvas (with 5% margin)
    const scaleX = (canvasWidth * 0.95) / pdfPageWidth;
    const scaleY = (canvasHeight * 0.95) / pdfPageHeight;
    const scale = Math.min(scaleX, scaleY);

    // Calculate offset to center the content
    const scaledWidth = pdfPageWidth * scale;
    const scaledHeight = pdfPageHeight * scale;
    const offsetX = (canvasWidth - scaledWidth) / 2;
    const offsetY = (canvasHeight - scaledHeight) / 2;

    pageImage.set({
      left: offsetX,
      top: offsetY,
      scaleX: scale,
      scaleY: scale,
      selectable: false,
      evented: false,
      hoverCursor: "default",
    });

    targetCanvas.add(pageImage);
    if (typeof targetCanvas.sendToBack === "function") {
      targetCanvas.sendToBack(pageImage);
    }

    // Extract text and overlay editable textboxes
    const textItems = await parsePdfPageToText(arrayBuffer, pageNum);
    const mergedItems = mergeNearbyTextItems(textItems);
    const textboxes = createFabricTextboxesFromMerged(mergedItems);

    textboxes.forEach((textbox) => {
      const scaledLeft = (textbox.left || 0) * scale + offsetX;
      const scaledTop = (textbox.top || 0) * scale + offsetY;
      const scaledWidth = (textbox.width || 200) * scale;
      const scaledFontSize = (textbox.fontSize || 12) * scale;

      // Position constraints
      const constrainedLeft = Math.max(10, Math.min(scaledLeft, canvasWidth - scaledWidth - 10));
      const constrainedTop = Math.max(10, Math.min(scaledTop, canvasHeight - 50));

      const maxWidth = canvasWidth - constrainedLeft - 20;
      const constrainedWidth = Math.min(scaledWidth, maxWidth);

      // White rectangle to cover original image text
      const paddingX = 2;
      const paddingY = 1;
      const rect = new fabric.Rect({
        left: constrainedLeft - paddingX,
        top: constrainedTop - paddingY,
        width: constrainedWidth + paddingX * 2,
        height: (textbox.fontSize || 12) * scale + paddingY * 2,
        fill: "#ffffff",
        selectable: false,
        evented: false,
      });

      targetCanvas.add(rect);

      textbox.set({
        left: constrainedLeft,
        top: constrainedTop,
        width: constrainedWidth,
        fontSize: scaledFontSize,
        backgroundColor: "transparent",
        textBackgroundColor: "",
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockMovementX: false,
        lockMovementY: false,
        lockScalingY: true,
        lockScalingFlip: true,
        borderColor: "#6366f1",
        cornerStrokeColor: "#6366f1",
        editable: true,
        splitByGrapheme: true,
      });

      targetCanvas.add(textbox);
    });

    targetCanvas.renderAll();
  };

  const addPageToCanvas = async (pageNum: number) => {
    if (!canvas) return;

    try {
      // Re-read the file to get a fresh ArrayBuffer
      const arrayBuffer = await pdf.file.arrayBuffer();
      
      await embedPdfPageAsImageWithEditableText(canvas, arrayBuffer, pageNum);
      
      onClose();
    } catch (error) {
      console.error("Failed to add PDF page to canvas:", error);
      alert("Failed to add PDF page to canvas. Please try again.");
    }
  };

  const applyAllPages = async () => {
    if (!canvas) return;

    try {
      // Re-read the file to get a fresh ArrayBuffer
      const arrayBuffer = await pdf.file.arrayBuffer();
      
      // Process first page to current canvas
      await processPdfPageToCanvas(canvas, arrayBuffer, 1);

      // Add remaining pages as new canvas pages
      for (let i = 2; i <= pdf.numPages; i++) {
        // Create new page and switch to it
        const newPageId = addPage();
        setCurrentPage(newPageId);
        
        // Wait for canvas to be initialized
        let attempts = 0;
        let newCanvas = null;
        while (attempts < 20 && !newCanvas) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          const store = useCanvasStore.getState();
          newCanvas = store.canvas;
          attempts++;
        }
        
        if (!newCanvas) {
          console.warn(`Failed to get canvas for page ${i} after ${attempts} attempts`);
          continue;
        }
        
        // Process page to new canvas
        await processPdfPageToCanvas(newCanvas, arrayBuffer, i);
      }

      onClose();
      alert(`Successfully added all ${pdf.numPages} pages to canvas.`);
    } catch (error) {
      console.error("Failed to apply all pages:", error);
      alert("Failed to apply all pages. Please try again.");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-lg shadow-xl w-[90vw] h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#e5e5e5]">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-[#6b7280]" />
            </button>
            <h2 className="text-lg font-semibold text-[#1a1a1a] truncate max-w-md">
              {pdf.file.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-[#f3f4f6] rounded transition-colors"
          >
            <X className="h-5 w-5 text-[#6b7280]" />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 p-4 border-b border-[#e5e5e5]">
          <Button
            onClick={() => {
              if (selectedPages.size > 0) {
                selectedPages.forEach((pageNum) => addPageToCanvas(pageNum));
              } else {
                alert("Please select at least one page to embed.");
              }
            }}
            className="bg-[#6366f1] hover:bg-[#4f46e5] text-white"
          >
            Embed design
          </Button>
          <Button
            onClick={applyAllPages}
            variant="outline"
            className="border border-[#e5e5e5] hover:bg-[#f9fafb]"
          >
            Apply all {pdf.numPages} pages
          </Button>
        </div>

        {/* Page Thumbnails Grid */}
        <div className="flex-1 overflow-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-[#6b7280]">Loading pages...</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
              {pageThumbnails.map((thumbnail, index) => {
                const pageNum = index + 1;
                const isSelected = selectedPages.has(pageNum);
                
                return (
                  <div
                    key={pageNum}
                    className="relative group cursor-pointer"
                    onClick={() => togglePageSelection(pageNum)}
                  >
                    <div
                      className={`relative border-2 rounded-lg overflow-hidden transition-all ${
                        isSelected
                          ? "border-[#6366f1] shadow-lg"
                          : "border-[#e5e5e5] hover:border-[#6366f1]"
                      }`}
                    >
                      {thumbnail ? (
                        <img
                          src={thumbnail}
                          alt={`Page ${pageNum}`}
                          className="w-full h-auto"
                        />
                      ) : (
                        <div className="w-full h-32 bg-gray-200 flex items-center justify-center">
                          <p className="text-xs text-gray-500">Failed to load</p>
                        </div>
                      )}
                      {isSelected && (
                        <div className="absolute top-2 right-2 bg-[#6366f1] rounded-full p-1">
                          <Check className="h-4 w-4 text-white" />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-2 py-1">
                        {pageNum} of {pdf.numPages}
                      </div>
                    </div>
                    <p className="text-xs text-[#6b7280] mt-1 text-center">
                      Page {pageNum}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
