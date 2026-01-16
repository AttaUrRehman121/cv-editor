"use client";

import { useEffect, useState, useCallback } from "react";
import { useCanvasStore } from "@/store/canvas-store";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  FileText,
  Type,
  Square,
  Circle,
  Minus,
  Image as ImageIcon,
  Upload,
  FileUp,
  X,
} from "lucide-react";
import { Icon } from "@iconify/react";
import Lottie from "lottie-react";
import { fabric } from "fabric";
import { parsePdfToCanvas, getPdfMetadata, type PDFMetadata } from "@/lib/utils/pdf-parser";
import PdfViewerModal from "./PdfViewerModal";
import { mergeNearbyTextItems, createFabricTextboxesFromMerged } from "@/lib/utils/text-merger";
import {
  iconifyIcons,
  lottieAnimations,
  openMojiCodes,
  iconifySvgUrl,
  openMojiSvgUrl,
  filterIcons,
  filterEmojis,
  filterAnimations,
} from "@/lib/utils/asset-sources";
import { renderLottieToDataUrl } from "@/lib/utils/lottie-render";
import { cvTemplates, addTemplateToCanvas } from "@/lib/utils/cv-templates";

type TabType = "templates" | "text" | "elements" | "uploads";
type ElementsCategory = "all" | "shapes" | "graphics" | "animations" | "emoji" | "charts" | "photos" | "videos" | "audio" | "forms" | "sheets" | "tables" | "frames" | "grids" | null;

function LottiePreview({ url }: { url: string }) {
  const [animationData, setAnimationData] = useState<any>(null);

  useEffect(() => {
    let isActive = true;
    fetch(url)
      .then((res) => res.json())
      .then((json) => {
        if (isActive) setAnimationData(json);
      })
      .catch(() => {
        if (isActive) setAnimationData(null);
      });
    return () => {
      isActive = false;
    };
  }, [url]);

  if (!animationData) {
    return <div className="h-20 w-20 rounded-md bg-gray-100" />;
  }

  return (
    <div className="h-20 w-20">
      <Lottie animationData={animationData} loop autoplay />
    </div>
  );
}

export default function LeftSidebar() {
  const { canvas, addObject, activeSidebarTab, setActiveSidebarTab } = useCanvasStore();
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploadedPdfs, setUploadedPdfs] = useState<PDFMetadata[]>([]);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [selectedPdf, setSelectedPdf] = useState<PDFMetadata | null>(null);
  const [isPdfViewerOpen, setIsPdfViewerOpen] = useState(false);
  const [elementsSearch, setElementsSearch] = useState("");
  const [elementsCategory, setElementsCategory] = useState<ElementsCategory>("all");
  const [elementColor, setElementColor] = useState("#6366f1");

  const handleTabClick = useCallback((tab: TabType) => {
    if (activeSidebarTab === tab) {
      setActiveSidebarTab(null); // Close if clicking active tab
    } else {
      setActiveSidebarTab(tab); // Open selected tab
    }
  }, [activeSidebarTab, setActiveSidebarTab]);

  const addTextObject = (text: string, fontSize: number = 24) => {
    if (!canvas) return;
    
    // Calculate center of canvas
    const canvasWidth = canvas.getWidth();
    const canvasHeight = canvas.getHeight();
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    
    const textbox = new fabric.Textbox(text, {
      left: centerX - 100, // Center horizontally (half of width 200)
      top: centerY - 25, // Center vertically (approximate)
      width: 200,
      fontSize,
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
    
    addObject(textbox);
  };

  const addShape = (shapeType: "rect" | "circle" | "line") => {
    if (!canvas) return;
    
    // Calculate center of canvas
    const canvasWidth = canvas.getWidth();
    const canvasHeight = canvas.getHeight();
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    
    let shape: any;
    
    switch (shapeType) {
      case "rect":
        shape = new fabric.Rect({
          left: centerX - 50, // Center horizontally (half of width 100)
          top: centerY - 50, // Center vertically (half of height 100)
          width: 100,
          height: 100,
          fill: elementColor,
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
          borderColor: elementColor,
          cornerStrokeColor: elementColor,
        });
        break;
      case "circle":
        shape = new fabric.Circle({
          left: centerX - 50, // Center horizontally (radius 50)
          top: centerY - 50, // Center vertically (radius 50)
          radius: 50,
          fill: elementColor,
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
          borderColor: elementColor,
          cornerStrokeColor: elementColor,
        });
        break;
      case "line":
        shape = new fabric.Line([centerX - 75, centerY, centerX + 75, centerY], {
          stroke: elementColor,
          strokeWidth: 2,
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
          borderColor: elementColor,
          cornerStrokeColor: elementColor,
        });
        break;
    }
    
    addObject(shape);
  };

  const addSvgToCanvas = (url: string, width: number = 120, color?: string) => {
    if (!canvas) return;
    
    const fillColor = color || elementColor;
    
    // Calculate center of canvas
    const canvasWidth = canvas.getWidth();
    const canvasHeight = canvas.getHeight();
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    
    // Try loading as SVG first, fallback to image if SVG fails
    fabric.loadSVGFromURL(
      url,
      (objects: any, options: any) => {
        try {
          if (!objects || objects.length === 0) {
            throw new Error("No SVG objects loaded");
          }
          const svg = fabric.util.groupSVGElements(objects, options);
          if (width) svg.scaleToWidth(width);
          // Apply color if it's a simple shape
          if (svg.type === "rect" || svg.type === "circle" || svg.type === "path" || svg.type === "group") {
            svg.set("fill", fillColor);
          }
          // Center the SVG on canvas
          svg.set({
            left: centerX - (svg.getScaledWidth() || width) / 2,
            top: centerY - (svg.getScaledHeight() || width) / 2,
            selectable: true,
            evented: true,
            hasControls: true,
            hasBorders: true,
            borderColor: fillColor,
            cornerStrokeColor: fillColor,
          });
          addObject(svg);
        } catch (error) {
          console.warn("SVG loading failed, falling back to image:", error);
          // Fallback to image loading
          fabric.Image.fromURL(
            url,
            (img: any) => {
              if (width) img.scaleToWidth(width);
              // Center the image on canvas
              img.set({
                left: centerX - (img.getScaledWidth() || width) / 2,
                top: centerY - (img.getScaledHeight() || width) / 2,
                selectable: true,
                evented: true,
                hasControls: true,
                hasBorders: true,
                borderColor: fillColor,
                cornerStrokeColor: fillColor,
              });
              addObject(img);
            },
            { crossOrigin: "anonymous" }
          );
        }
      },
      undefined, // reviver
      { crossOrigin: "anonymous" } // options for CORS
    );
  };

  const addLottieToCanvas = async (url: string, width: number = 200, height: number = 200) => {
    if (!canvas) return;
    try {
      // Calculate center of canvas
      const canvasWidth = canvas.getWidth();
      const canvasHeight = canvas.getHeight();
      const centerX = canvasWidth / 2;
      const centerY = canvasHeight / 2;
      
      const dataUrl = await renderLottieToDataUrl(url, width, height);
      fabric.Image.fromURL(dataUrl, (img: any) => {
        if (width) img.scaleToWidth(width);
        // Center the image on canvas
        img.set({
          left: centerX - (img.getScaledWidth() || width) / 2,
          top: centerY - (img.getScaledHeight() || height) / 2,
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          borderColor: "#6366f1",
          cornerStrokeColor: "#6366f1",
        });
        addObject(img);
      });
    } catch (error) {
      console.error("Failed to add Lottie animation:", error);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !canvas) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const imgUrl = e.target?.result as string;
      setUploadedImages((prev) => [...prev, imgUrl]);

      // Calculate center of canvas
      const canvasWidth = canvas.getWidth();
      const canvasHeight = canvas.getHeight();
      const centerX = canvasWidth / 2;
      const centerY = canvasHeight / 2;

      // Create fabric image
      fabric.Image.fromURL(imgUrl, (img: any) => {
        img.set({
          scaleX: 0.5,
          scaleY: 0.5,
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
          borderColor: "#6366f1",
          cornerStrokeColor: "#6366f1",
        });
        // Center the image on canvas after scaling
        img.set({
          left: centerX - (img.getScaledWidth() || 0) / 2,
          top: centerY - (img.getScaledHeight() || 0) / 2,
        });
        addObject(img);
      });
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const addImageToCanvas = (imageUrl: string) => {
    if (!canvas) return;
    
    // Calculate center of canvas
    const canvasWidth = canvas.getWidth();
    const canvasHeight = canvas.getHeight();
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    
    fabric.Image.fromURL(imageUrl, (img: any) => {
      img.set({
        scaleX: 0.5,
        scaleY: 0.5,
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockMovementX: false,
        lockMovementY: false,
        borderColor: "#6366f1",
        cornerStrokeColor: "#6366f1",
      });
      // Center the image on canvas after scaling
      img.set({
        left: centerX - (img.getScaledWidth() || 0) / 2,
        top: centerY - (img.getScaledHeight() || 0) / 2,
      });
      addObject(img);
    });
  };

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoadingPdf(true);
    try {
      const pdfMetadata = await getPdfMetadata(file);
      setUploadedPdfs((prev) => [...prev, pdfMetadata]);
    } catch (error: any) {
      console.error("Error loading PDF:", error);
      const errorMessage = error?.message || "Failed to load PDF. Please try again.";
      alert(errorMessage);
    } finally {
      setIsLoadingPdf(false);
      event.target.value = "";
    }
  };

  const handlePdfClick = (pdf: PDFMetadata) => {
    setSelectedPdf(pdf);
    setIsPdfViewerOpen(true);
  };

  return (
    <>
      {/* Vertical Dark Sidebar */}
      <div className="w-20 bg-[#0e1318] border-r border-[#1f2937] flex flex-col items-center py-4 gap-4 relative z-0">
        <TooltipProvider>
          {/* Templates Tab */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => handleTabClick("templates")}
                className={`w-12 h-12 flex items-center justify-center rounded-lg transition-all ${
                  activeSidebarTab === "templates"
                    ? "bg-white/10 text-white"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <FileText className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>Templates</p>
            </TooltipContent>
          </Tooltip>

          {/* Text Tab */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => handleTabClick("text")}
                className={`w-12 h-12 flex items-center justify-center rounded-lg transition-all ${
                  activeSidebarTab === "text"
                    ? "bg-white/10 text-white"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Type className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>Text</p>
            </TooltipContent>
          </Tooltip>

          {/* Elements Tab */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => handleTabClick("elements")}
                className={`w-12 h-12 flex items-center justify-center rounded-lg transition-all ${
                  activeSidebarTab === "elements"
                    ? "bg-white/10 text-white"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Square className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>Elements</p>
            </TooltipContent>
          </Tooltip>

          {/* Uploads Tab */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => handleTabClick("uploads")}
                className={`w-12 h-12 flex items-center justify-center rounded-lg transition-all ${
                  activeSidebarTab === "uploads"
                    ? "bg-white/10 text-white"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <ImageIcon className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>Uploads</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      {/* Slide-out Panel */}
      {activeSidebarTab && (
        <div className="w-64 border-r border-[#e5e5e5] bg-white overflow-y-auto relative z-0">
          {/* Panel Header */}
          <div className="flex items-center justify-between p-4 border-b border-[#e5e5e5]">
            <h3 className="text-sm font-semibold text-[#1a1a1a] capitalize">
              {activeSidebarTab}
            </h3>
            <button
              onClick={() => setActiveSidebarTab(null)}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Panel Content */}
          <div className="p-4">
            {activeSidebarTab === "templates" && (
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-[#1a1a1a] mb-3">Professional CV Templates</h4>
                  <p className="text-xs text-gray-500 mb-4">
                    ATS-approved templates. Click to add to canvas and customize.
                  </p>
                  
                  <div className="space-y-3">
                    {cvTemplates.map((template) => (
                      <button
                        key={template.id}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (canvas) {
                            addTemplateToCanvas(canvas, template);
                          }
                        }}
                        className="w-full text-left p-4 bg-white border border-[#e5e5e5] rounded-lg hover:border-[#6366f1] hover:bg-[#f9fafb] transition-all group"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h5 className="font-semibold text-sm text-[#1a1a1a] group-hover:text-[#6366f1]">
                                {template.name}
                              </h5>
                              <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-[#f3f4f6] text-[#6b7280] uppercase">
                                {template.category}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500">{template.description}</p>
                            <div className="mt-2 flex items-center gap-2 text-[10px] text-[#22c55e]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]"></span>
                              <span>ATS-Friendly</span>
                            </div>
                          </div>
                          <div className="flex-shrink-0">
                            <div className="w-16 h-20 bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] rounded border-2 border-[#e5e5e5] group-hover:border-[#6366f1] transition-colors flex items-center justify-center">
                              <FileText className="h-6 w-6 text-white opacity-80" />
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                  
                  <div className="mt-6 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-xs text-blue-800">
                      <strong>Tip:</strong> All templates are fully editable. Click any text to modify it, drag to reposition, and use the toolbar to change fonts and styles.
                    </p>
                  </div>
            </div>
          </div>
            )}

            {activeSidebarTab === "text" && (
              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-[#1a1a1a] mb-3">Text styles</h4>
          <div className="space-y-2">
                    <button
              draggable
              onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Heading", fontSize: 32 })
                        );
                e.dataTransfer.effectAllowed = "copy";
              }}
                      className="flex items-center gap-3 w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left group cursor-move"
            >
                      <div className="flex-1">
                        <div className="font-semibold text-xl text-[#1a1a1a]">Heading</div>
            </div>
                    </button>
                    <button
              draggable
              onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Subheading", fontSize: 20 })
                        );
                e.dataTransfer.effectAllowed = "copy";
              }}
                      className="flex items-center gap-3 w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left group cursor-move"
            >
                      <div className="flex-1">
                        <div className="font-medium text-base text-[#1a1a1a]">Subheading</div>
            </div>
                    </button>
                    <button
              draggable
              onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Body text", fontSize: 16 })
                        );
                e.dataTransfer.effectAllowed = "copy";
              }}
                      className="flex items-center gap-3 w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left group cursor-move"
                    >
                      <div className="flex-1">
                        <div className="text-sm text-[#1a1a1a]">Body text</div>
                      </div>
                    </button>
            </div>
          </div>
                
                <Separator className="bg-[#e5e5e5]" />

                <div>
                  <h4 className="text-xs font-semibold text-[#1a1a1a] mb-3">Font combinations</h4>
          <div className="space-y-2">
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Helvetica", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left cursor-move"
                    >
                      <div style={{ fontFamily: "Helvetica" }} className="text-lg text-[#1a1a1a]">Helvetica</div>
                    </button>
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Georgia", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left cursor-move"
                    >
                      <div style={{ fontFamily: "Georgia" }} className="text-lg text-[#1a1a1a]">Georgia</div>
                    </button>
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Courier New", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all cursor-move"
                    >
                      <div style={{ fontFamily: "Courier New" }} className="text-lg text-[#1a1a1a]">Courier New</div>
                    </button>
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Verdana", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left cursor-move"
                    >
                      <div style={{ fontFamily: "Verdana" }} className="text-lg text-[#1a1a1a]">Verdana</div>
                    </button>
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Open Sans", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left cursor-move"
                    >
                      <div style={{ fontFamily: "Open Sans" }} className="text-lg text-[#1a1a1a]">Open Sans</div>
                    </button>
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Montserrat", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left cursor-move"
                    >
                      <div style={{ fontFamily: "Montserrat" }} className="text-lg text-[#1a1a1a]">Montserrat</div>
                    </button>
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Playfair Display", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left cursor-move"
                    >
                      <div style={{ fontFamily: "Playfair Display" }} className="text-lg text-[#1a1a1a]">Playfair Display</div>
                    </button>
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Merriweather", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left cursor-move"
                    >
                      <div style={{ fontFamily: "Merriweather" }} className="text-lg text-[#1a1a1a]">Merriweather</div>
                    </button>
                    <button
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "text/plain",
                          JSON.stringify({ type: "text", text: "Impact", fontSize: 24 })
                        );
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      className="w-full p-3 bg-white border border-[#e5e5e5] rounded-md hover:bg-[#f9fafb] hover:border-[#6366f1] transition-all text-left cursor-move"
                    >
                      <div style={{ fontFamily: "Impact" }} className="text-lg text-[#1a1a1a]">Impact</div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeSidebarTab === "elements" && (
              <div className="space-y-4">
                {/* Search */}
                <div className="relative">
                  <input
                    value={elementsSearch}
                    onChange={(e) => {
                      setElementsSearch(e.target.value);
                      if (e.target.value) setElementsCategory("all");
                    }}
                    placeholder="Search elements"
                    className="w-full rounded-md border border-[#e5e5e5] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
                  />
                </div>

                {/* Color Picker */}
                <div className="flex items-center gap-3 py-2">
                  <label className="text-xs font-medium text-[#6b7280] whitespace-nowrap">Color:</label>
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="color"
                      value={elementColor}
                      onChange={(e) => setElementColor(e.target.value)}
                      className="h-8 w-12 rounded border border-[#e5e5e5] cursor-pointer"
                      title="Select element color"
                    />
                    <input
                      type="text"
                      value={elementColor}
                      onChange={(e) => {
                        if (/^#[0-9A-F]{6}$/i.test(e.target.value)) {
                          setElementColor(e.target.value);
                        }
                      }}
                      className="flex-1 rounded-md border border-[#e5e5e5] px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#6366f1]"
                      placeholder="#6366f1"
                    />
                  </div>
                  {/* Quick color presets */}
                  <div className="flex items-center gap-1">
                    {["#6366f1", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#000000"].map((color) => (
                      <button
                        key={color}
                        onClick={() => setElementColor(color)}
                        className={`w-5 h-5 rounded border-2 transition-all ${
                          elementColor === color ? "border-[#1a1a1a] scale-110" : "border-[#e5e5e5] hover:border-[#6366f1]"
                        }`}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                </div>

                {/* Back button if in category */}
                {elementsCategory !== "all" && elementsCategory !== null && (
                  <button
                    onClick={() => setElementsCategory("all")}
                    className="flex items-center gap-2 text-sm text-[#6366f1] hover:text-[#4f46e5]"
                  >
                    ← Back to categories
                  </button>
                )}

                {/* Quick chips */}
                {elementsCategory === "all" && (
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "Frame", type: "shape", shapeType: "rect" },
                      { label: "Square", type: "shape", shapeType: "rect" },
                      { label: "Line", type: "shape", shapeType: "line" },
                      { label: "Circle", type: "shape", shapeType: "circle" },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        onClick={() => addShape(chip.shapeType as "rect" | "circle" | "line")}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            "text/plain",
                            JSON.stringify({ type: chip.type, shapeType: chip.shapeType, color: elementColor })
                          );
                          e.dataTransfer.effectAllowed = "copy";
                        }}
                        className="rounded-full border border-[#e5e5e5] px-3 py-1 text-xs text-[#374151] hover:border-[#6366f1] hover:text-[#6366f1] cursor-move"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Generate images */}
                {elementsCategory === "all" && (
                  <Button variant="outline" className="w-full justify-between">
                    <span className="flex items-center gap-2 text-sm">
                      ✨ Generate images
                    </span>
                    <span className="text-gray-500">▾</span>
                  </Button>
                )}

                {elementsCategory === "all" && <Separator className="bg-[#e5e5e5]" />}

                {/* Browse categories */}
                {elementsCategory === "all" && (
                  <div>
                    <h4 className="text-sm font-semibold text-[#1a1a1a] mb-3">Browse categories</h4>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      {[
                        { label: "Shapes", icon: <Square className="h-5 w-5" />, category: "shapes" as ElementsCategory },
                        { label: "Graphics", icon: <ImageIcon className="h-5 w-5" />, category: "graphics" as ElementsCategory },
                        { label: "Animations", icon: <Type className="h-5 w-5" />, category: "animations" as ElementsCategory },
                        { label: "Emoji", icon: <Type className="h-5 w-5" />, category: "emoji" as ElementsCategory },
                        { label: "Charts", icon: <Square className="h-5 w-5" />, category: "charts" as ElementsCategory },
                        { label: "Photos", icon: <ImageIcon className="h-5 w-5" />, category: "photos" as ElementsCategory },
                        { label: "Videos", icon: <ImageIcon className="h-5 w-5" />, category: "videos" as ElementsCategory },
                        { label: "Audio", icon: <ImageIcon className="h-5 w-5" />, category: "audio" as ElementsCategory },
                        { label: "Forms", icon: <Square className="h-5 w-5" />, category: "forms" as ElementsCategory },
                        { label: "Sheets", icon: <Square className="h-5 w-5" />, category: "sheets" as ElementsCategory },
                        { label: "Tables", icon: <Square className="h-5 w-5" />, category: "tables" as ElementsCategory },
                        { label: "Frames", icon: <Square className="h-5 w-5" />, category: "frames" as ElementsCategory },
                        { label: "Grids", icon: <Square className="h-5 w-5" />, category: "grids" as ElementsCategory },
                      ].map((item) => (
                        <button
                          key={item.label}
                          onClick={() => setElementsCategory(item.category)}
                          className="flex flex-col items-center gap-2 rounded-lg border border-[#e5e5e5] p-3 text-xs text-[#4b5563] hover:border-[#6366f1] hover:bg-[#f9fafb] transition-all"
                        >
                          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#f3f4f6] text-[#6366f1]">
                            {item.icon}
                          </div>
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Filtered/Selected Category Content */}
                {(elementsCategory !== "all" || elementsSearch) && (
                  <>
            <Separator className="bg-[#e5e5e5]" />

                    {/* Graphics/Icons */}
                    {(elementsCategory === "graphics" || elementsCategory === "shapes" || elementsCategory === "all" || elementsSearch) && (
                      <div>
                        <h4 className="text-sm font-semibold text-[#1a1a1a] mb-3">
                          {elementsCategory === "graphics" ? "Graphics" : elementsCategory === "shapes" ? "Shapes" : "Graphics & Shapes"}
                        </h4>
                        <div className="grid grid-cols-4 gap-3">
                          {filterIcons(elementsSearch)
                            .filter((item) => {
                              if (elementsCategory === "all" && !elementsSearch) return true;
                              if (elementsSearch) return true;
                              return item.category === elementsCategory;
                            })
                            .map((item) => {
                              const url = iconifySvgUrl(item.icon, elementColor);
                              return (
                                <button
                                  key={item.icon}
              draggable
              onDragStart={(e) => {
                                    e.dataTransfer.setData(
                                      "text/plain",
                                      JSON.stringify({ type: "svg", url, width: 120, height: 120, color: elementColor })
                                    );
                e.dataTransfer.effectAllowed = "copy";
              }}
                                  onClick={() => addSvgToCanvas(url, 120, elementColor)}
                                  className="flex flex-col items-center gap-2 rounded-md border border-[#e5e5e5] p-2 hover:border-[#6366f1] cursor-move"
                                >
                                  <Icon icon={item.icon} color={elementColor} width={28} height={28} />
                                  <span className="text-[10px] text-[#6b7280]">{item.name}</span>
                                </button>
                              );
                            })}
                        </div>
            </div>
                    )}

                    {/* Emoji */}
                    {(elementsCategory === "emoji" || elementsCategory === "all" || elementsSearch) && (
                      <div>
                        <h4 className="text-sm font-semibold text-[#1a1a1a] mb-3">Emoji</h4>
                        <div className="grid grid-cols-6 gap-2">
                          {filterEmojis(elementsSearch)
                            .filter((emoji) => {
                              if (elementsCategory === "all" && !elementsSearch) return true;
                              if (elementsSearch) return true;
                              return emoji.category === elementsCategory;
                            })
                            .map((emoji, index) => {
                              const url = openMojiSvgUrl(emoji.code);
                              return (
                                <button
                                  key={`emoji-${emoji.code}-${emoji.name}-${index}`}
              draggable
              onDragStart={(e) => {
                                    e.dataTransfer.setData(
                                      "text/plain",
                                      JSON.stringify({ type: "svg", url, width: 80, height: 80 })
                                    );
                e.dataTransfer.effectAllowed = "copy";
              }}
                                  onClick={() => addSvgToCanvas(url, 80)}
                                  className="flex items-center justify-center rounded-md border border-[#e5e5e5] p-2 hover:border-[#6366f1] cursor-move"
                                  title={emoji.name}
                                >
                                  <img src={url} alt={emoji.name} className="h-8 w-8" />
                                </button>
                              );
                            })}
                        </div>
            </div>
                    )}

                    {/* Animations */}
                    {(elementsCategory === "animations" || elementsCategory === "all" || elementsSearch) && (
                      <div>
                        <h4 className="text-sm font-semibold text-[#1a1a1a] mb-3">Animations</h4>
                        <div className="grid grid-cols-2 gap-3">
                          {filterAnimations(elementsSearch)
                            .filter((anim) => {
                              if (elementsCategory === "all" && !elementsSearch) return true;
                              if (elementsSearch) return true;
                              return anim.category === elementsCategory;
                            })
                            .map((anim, index) => (
                              <button
                                key={`lottie-${anim.name}-${index}-${anim.url}`}
              draggable
              onDragStart={(e) => {
                                  e.dataTransfer.setData(
                                    "text/plain",
                                    JSON.stringify({ type: "lottie", url: anim.url, width: 200, height: 200 })
                                  );
                e.dataTransfer.effectAllowed = "copy";
              }}
                                onClick={() => addLottieToCanvas(anim.url, 200)}
                                className="flex flex-col items-center gap-2 rounded-md border border-[#e5e5e5] p-3 hover:border-[#6366f1] cursor-move"
                              >
                                <LottiePreview url={anim.url} />
                                <span className="text-xs text-[#6b7280]">{anim.name}</span>
                              </button>
                            ))}
            </div>
          </div>
                    )}

                    {/* Placeholder categories */}
                    {(elementsCategory === "photos" || elementsCategory === "videos" || elementsCategory === "audio" || 
                      elementsCategory === "forms" || elementsCategory === "sheets" || elementsCategory === "tables" || 
                      elementsCategory === "frames" || elementsCategory === "grids" || elementsCategory === "charts") && (
                      <div className="text-center py-8 text-sm text-gray-500">
                        <p>Coming soon: {elementsCategory}</p>
                        <p className="text-xs mt-2">This category will be available in a future update.</p>
            </div>
                    )}
                  </>
                )}
              </div>
            )}

            {activeSidebarTab === "uploads" && (
              <div className="space-y-4">
            <label>
              <input
                type="file"
                accept="application/pdf"
                onChange={handlePdfUpload}
                className="hidden"
                disabled={isLoadingPdf}
              />
              <Button variant="outline" className="w-full" asChild disabled={isLoadingPdf}>
                <span className="cursor-pointer">
                  <FileUp className="mr-2 h-4 w-4" />
                  {isLoadingPdf ? "Loading PDF..." : "Upload PDF"}
                </span>
              </Button>
            </label>
            <label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <Button variant="outline" className="w-full" asChild>
                <span className="cursor-pointer">
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Image
                </span>
              </Button>
            </label>
            <Separator />
            
            {/* Uploaded PDFs */}
            {uploadedPdfs.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-[#1a1a1a]">PDFs</h4>
                {uploadedPdfs.map((pdf, index) => (
                  <div
                    key={index}
                    className="relative cursor-pointer rounded border border-[#e5e5e5] p-3 hover:border-[#6366f1] hover:bg-[#f9fafb] transition-all"
                    onClick={() => handlePdfClick(pdf)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 w-12 h-12 bg-[#f3f4f6] rounded flex items-center justify-center">
                        <FileText className="h-6 w-6 text-[#6366f1]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#1a1a1a] truncate">
                          {pdf.file.name}
                        </p>
                        <p className="text-xs text-[#6b7280]">
                          {pdf.numPages} {pdf.numPages === 1 ? "page" : "pages"}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Uploaded Images */}
            <div className="space-y-2">
              {uploadedImages.length === 0 && uploadedPdfs.length === 0 ? (
                <p className="text-xs text-gray-500">No files uploaded</p>
              ) : uploadedImages.length > 0 ? (
                <>
                  {uploadedPdfs.length > 0 && <h4 className="text-sm font-semibold text-[#1a1a1a]">Images</h4>}
                  {uploadedImages.map((url, index) => (
                  <div
                    key={index}
                      className="cursor-pointer rounded border border-[#e5e5e5] p-2 hover:border-[#6366f1] hover:bg-[#f9fafb] transition-all"
                    onClick={() => addImageToCanvas(url)}
                  >
                    <img
                      src={url}
                      alt={`Upload ${index + 1}`}
                      className="h-20 w-full object-cover rounded"
                    />
                  </div>
                  ))}
                </>
              ) : null}
            </div>
          </div>
            )}
            
            {/* PDF Viewer Modal */}
            {selectedPdf && (
              <PdfViewerModal
                pdf={selectedPdf}
                isOpen={isPdfViewerOpen}
                onClose={() => {
                  setIsPdfViewerOpen(false);
                  setSelectedPdf(null);
                }}
              />
              )}
            </div>
          </div>
      )}
      
      {/* PDF Viewer Modal */}
      {selectedPdf && (
        <PdfViewerModal
          pdf={selectedPdf}
          isOpen={isPdfViewerOpen}
          onClose={() => {
            setIsPdfViewerOpen(false);
            setSelectedPdf(null);
          }}
        />
      )}
    </>
  );
}
