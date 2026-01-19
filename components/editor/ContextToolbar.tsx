"use client";

import { useCanvasStore } from "@/store/canvas-store";
import { fabric } from "fabric";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Type,
  Minus,
  Lock,
  Copy,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const FONT_FAMILIES = [
  "Arial",
  "Helvetica",
  "Times New Roman",
  "Courier New",
  "Georgia",
  "Verdana",
  "Lato",
  "Roboto",
  "Open Sans",
  "Montserrat",
  "Inter",
  "Poppins",
  "Raleway",
  "Playfair Display",
  "Merriweather",
  "Comic Sans MS",
  "Impact",
];

export default function ContextToolbar() {
  const { selectedObjects, toolbarState, updateToolbarState, canvas, undo, redo, historyPast, historyFuture } =
    useCanvasStore();
  
  const hasSelection = selectedObjects.length > 0;
  const isTextSelected = hasSelection && selectedObjects.some(obj => {
    const fabricType = obj.fabricObject.type;
    return fabricType === "textbox" || fabricType === "text" || fabricType === "i-text";
  });
  
  const handleDelete = () => {
    if (canvas && selectedObjects.length > 0) {
      selectedObjects.forEach(({ fabricObject }) => {
        canvas.remove(fabricObject);
      });
      canvas.renderAll();
    }
  };

  const handleDuplicate = () => {
    if (canvas && selectedObjects.length > 0) {
      selectedObjects.forEach(({ fabricObject }) => {
        fabricObject.clone((cloned: any) => {
          cloned.set({
            left: (fabricObject.left || 0) + 20,
            top: (fabricObject.top || 0) + 20,
          });
          canvas.add(cloned);
          canvas.setActiveObject(cloned);
          canvas.renderAll();
        });
      });
    }
  };

  const handleLock = () => {
    if (canvas && selectedObjects.length > 0) {
      selectedObjects.forEach(({ fabricObject }) => {
        const obj: any = fabricObject as any;
        const locked = !obj.locked;
        obj.locked = locked;
        if (locked) {
          obj.set({
            lockMovementX: true,
            lockMovementY: true,
            lockScalingX: true,
            lockScalingY: true,
            lockRotation: true,
            hasControls: false,
          });
          if (obj.type === "textbox" || obj.type === "text" || obj.type === "i-text") {
            obj.editable = false;
          }
        } else {
          obj.set({
            lockMovementX: false,
            lockMovementY: false,
            lockScalingX: false,
            lockScalingY: false,
            lockRotation: false,
            hasControls: true,
          });
          if (obj.type === "textbox" || obj.type === "text" || obj.type === "i-text") {
            obj.editable = true;
          }
        }
      });
      canvas.renderAll();
    }
  };

  const getZoomPercent = () => {
    if (!canvas) return 100;
    const z = canvas.getZoom?.() ?? 1;
    return Math.round(z * 100);
  };

  const zoomTo = (nextZoom: number) => {
    if (!canvas) return;
    const z = Math.max(0.3, Math.min(nextZoom, 3));
    const center = canvas.getCenter();
    canvas.zoomToPoint(new fabric.Point(center.left, center.top), z);
    canvas.requestRenderAll();
  };

  const handleZoomIn = () => {
    if (!canvas) return;
    const z = canvas.getZoom?.() ?? 1;
    zoomTo(z * 1.1);
  };

  const handleZoomOut = () => {
    if (!canvas) return;
    const z = canvas.getZoom?.() ?? 1;
    zoomTo(z / 1.1);
  };

  const handleZoomReset = () => zoomTo(1);

  const applyListStyle = (mode: "none" | "bullet" | "circle" | "dash" | "numbered") => {
    if (!canvas || selectedObjects.length === 0) return;
    selectedObjects.forEach(({ fabricObject }) => {
      const t = fabricObject as any;
      const isText = t?.type === "textbox" || t?.type === "text" || t?.type === "i-text";
      if (!isText) return;
      const raw = String(t.text ?? "");
      const lines = raw.split("\n");
      
      // Helpers to strip any existing list prefix
      const stripPrefix = (line: string) =>
        line
          .replace(/^\s*•\s+/, "")
          .replace(/^\s*○\s+/, "")
          .replace(/^\s*-\s+/, "")
          .replace(/^\s*\d+\.\s+/, "");

      if (mode === "none") {
        const next = lines
          .map((line) => {
            if (line.trim().length === 0) return line;
            return stripPrefix(line);
          })
          .join("\n");
        t.set("text", next);
        t.dirty = true;
        return;
      }

      const next = lines
        .map((line) => {
          if (line.trim().length === 0) return line;
          const leading = line.match(/^\s*/)?.[0] ?? "";
          const rest = stripPrefix(line.slice(leading.length));
          if (mode === "bullet") return `${leading}• ${rest}`;
          if (mode === "circle") return `${leading}○ ${rest}`;
          if (mode === "dash") return `${leading}- ${rest}`;
          // numbered
          return `${leading}${rest}`; // placeholder, replaced below
        })
        .join("\n");

      if (mode === "numbered") {
        const numbered = lines
          .map((line, idx) => {
            if (line.trim().length === 0) return line;
            const leading = line.match(/^\s*/)?.[0] ?? "";
            const rest = stripPrefix(line.slice(leading.length));
            return `${leading}${idx + 1}. ${rest}`;
          })
          .join("\n");
        t.set("text", numbered);
      } else {
        t.set("text", next);
      }
      t.dirty = true;
    });
    canvas.requestRenderAll();
  };
  
  // Text toolbar - shown when text object is selected
  if (isTextSelected) {
    return (
      <div className="flex h-12 items-center gap-2 border-b border-[#e5e5e5] bg-white px-4 overflow-x-auto">
        {/* Font Family */}
        <Select
          value={toolbarState.fontFamily || "Arial"}
          onValueChange={(value) => updateToolbarState({ fontFamily: value })}
        >
          <SelectTrigger className="w-[140px] h-8 text-sm border-[#e5e5e5]">
            <SelectValue placeholder="Font" />
          </SelectTrigger>
          <SelectContent>
            {FONT_FAMILIES.map((font) => (
              <SelectItem key={font} value={font} style={{ fontFamily: font }}>
                {font}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        
        {/* Font Size */}
        <div className="flex items-center border border-[#e5e5e5] rounded-md h-8">
          <button
            type="button"
            onClick={() => updateToolbarState({ fontSize: Math.max(8, (toolbarState.fontSize || 16) - 1) })}
            className="px-2 py-1 hover:bg-[#f9fafb] text-[#6b7280] text-sm"
          >
            −
          </button>
          <input
            type="number"
            value={toolbarState.fontSize || 16}
            onChange={(e) => updateToolbarState({ fontSize: parseInt(e.target.value) || 16 })}
            className="w-12 px-2 py-1 text-sm text-center border-x border-[#e5e5e5] focus:outline-none focus:ring-1 focus:ring-[#6366f1] text-[#1a1a1a] bg-white"
            min={8}
            max={200}
          />
          <button
            type="button"
            onClick={() => updateToolbarState({ fontSize: Math.min(200, (toolbarState.fontSize || 16) + 1) })}
            className="px-2 py-1 hover:bg-[#f9fafb] text-[#6b7280] text-sm"
          >
            +
          </button>
        </div>
        
        <Separator orientation="vertical" className="h-6 bg-[#e5e5e5]" />
        
        {/* Text Color */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 border-[#e5e5e5]"
          onClick={() => {
            const input = document.createElement("input");
            input.type = "color";
            input.value = toolbarState.fill || "#000000";
            input.onchange = (e) => {
              updateToolbarState({ fill: (e.target as HTMLInputElement).value });
            };
            input.click();
          }}
        >
          <div className="relative">
            <Type className="h-4 w-4 text-[#6b7280]" />
            <div
              className="absolute bottom-0 left-0 right-0 h-1 rounded-sm"
              style={{ backgroundColor: toolbarState.fill || "#000000" }}
            />
          </div>
        </Button>
        
        <Separator orientation="vertical" className="h-6 bg-[#e5e5e5]" />
        
        {/* Bold */}
        <Button
          variant={toolbarState.fontWeight === "bold" ? "default" : "ghost"}
          size="icon"
          className={`h-8 w-8 ${toolbarState.fontWeight === "bold" ? "bg-[#6366f1] text-white hover:bg-[#4f46e5]" : ""}`}
          onClick={() =>
            updateToolbarState({
              fontWeight: toolbarState.fontWeight === "bold" ? "normal" : "bold",
            })
          }
        >
          <Bold className="h-4 w-4" />
        </Button>
        
        {/* Italic */}
        <Button
          variant={toolbarState.fontStyle === "italic" ? "default" : "ghost"}
          size="icon"
          className={`h-8 w-8 ${toolbarState.fontStyle === "italic" ? "bg-[#6366f1] text-white hover:bg-[#4f46e5]" : ""}`}
          onClick={() =>
            updateToolbarState({
              fontStyle: toolbarState.fontStyle === "italic" ? "normal" : "italic",
            })
          }
        >
          <Italic className="h-4 w-4" />
        </Button>
        
        {/* Underline */}
        <Button
          variant={toolbarState.textDecoration === "underline" ? "default" : "ghost"}
          size="icon"
          className={`h-8 w-8 ${toolbarState.textDecoration === "underline" ? "bg-[#6366f1] text-white hover:bg-[#4f46e5]" : ""}`}
          onClick={() =>
            updateToolbarState({
              textDecoration: toolbarState.textDecoration === "underline" ? "none" : "underline",
            })
          }
        >
          <Underline className="h-4 w-4" />
        </Button>
        
        {/* Strikethrough */}
        <Button
          variant={toolbarState.textDecoration === "line-through" ? "default" : "ghost"}
          size="icon"
          className={`h-8 w-8 ${toolbarState.textDecoration === "line-through" ? "bg-[#6366f1] text-white hover:bg-[#4f46e5]" : ""}`}
          onClick={() =>
            updateToolbarState({
              textDecoration: toolbarState.textDecoration === "line-through" ? "none" : "line-through",
            })
          }
        >
          <Strikethrough className="h-4 w-4" />
        </Button>
        
        <Separator orientation="vertical" className="h-6 bg-[#e5e5e5]" />
        
        {/* Alignment */}
        <div className="flex items-center gap-0.5">
          <Button
            variant={toolbarState.textAlign === "left" ? "default" : "ghost"}
            size="icon"
            className={`h-8 w-8 ${toolbarState.textAlign === "left" ? "bg-[#6366f1] text-white hover:bg-[#4f46e5]" : ""}`}
            onClick={() => updateToolbarState({ textAlign: "left" })}
          >
            <AlignLeft className="h-4 w-4" />
          </Button>
          <Button
            variant={toolbarState.textAlign === "center" ? "default" : "ghost"}
            size="icon"
            className={`h-8 w-8 ${toolbarState.textAlign === "center" ? "bg-[#6366f1] text-white hover:bg-[#4f46e5]" : ""}`}
            onClick={() => updateToolbarState({ textAlign: "center" })}
          >
            <AlignCenter className="h-4 w-4" />
          </Button>
          <Button
            variant={toolbarState.textAlign === "right" ? "default" : "ghost"}
            size="icon"
            className={`h-8 w-8 ${toolbarState.textAlign === "right" ? "bg-[#6366f1] text-white hover:bg-[#4f46e5]" : ""}`}
            onClick={() => updateToolbarState({ textAlign: "right" })}
          >
            <AlignRight className="h-4 w-4" />
          </Button>
          <Button
            variant={toolbarState.textAlign === "justify" ? "default" : "ghost"}
            size="icon"
            className={`h-8 w-8 ${toolbarState.textAlign === "justify" ? "bg-[#6366f1] text-white hover:bg-[#4f46e5]" : ""}`}
            onClick={() => updateToolbarState({ textAlign: "justify" })}
          >
            <AlignJustify className="h-4 w-4" />
          </Button>
        </div>

        {/* Bullets / Lists */}
        <Separator orientation="vertical" className="h-6 bg-[#e5e5e5]" />
        <div className="flex items-center">
          <Button
            variant="ghost"
            className="h-8 px-2"
            onClick={() => applyListStyle("bullet")}
            title="Bulleted list"
          >
            •
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-6 text-xs">
                ▾
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-40 text-xs">
              <DropdownMenuItem onClick={() => applyListStyle("bullet")}>Bullets •</DropdownMenuItem>
              <DropdownMenuItem onClick={() => applyListStyle("circle")}>Hollow bullets ○</DropdownMenuItem>
              <DropdownMenuItem onClick={() => applyListStyle("dash")}>Dashes -</DropdownMenuItem>
              <DropdownMenuItem onClick={() => applyListStyle("numbered")}>Numbered 1. 2. 3.</DropdownMenuItem>
              <DropdownMenuItem onClick={() => applyListStyle("none")}>Remove list</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        
        {/* Line Height */}
        <Separator orientation="vertical" className="h-6 bg-[#e5e5e5]" />
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <div className="flex flex-col gap-0.5">
                <Minus className="h-2 w-3 text-[#6b7280]" />
                <Minus className="h-2 w-3 text-[#6b7280]" />
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-32">
            <DropdownMenuItem onClick={() => updateToolbarState({ lineHeight: 1.0 })}>
              1.0
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => updateToolbarState({ lineHeight: 1.2 })}>
              1.2
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => updateToolbarState({ lineHeight: 1.5 })}>
              1.5
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => updateToolbarState({ lineHeight: 1.8 })}>
              1.8
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => updateToolbarState({ lineHeight: 2.0 })}>
              2.0
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        
        <div className="flex-1" />

        {/* Zoom + history controls */}
        <div className="flex items-center gap-1 text-xs text-[#6b7280]">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={undo}
            title="Undo (Ctrl/Cmd+Z)"
            disabled={!historyPast?.length}
          >
            <RotateCcw className="h-4 w-4 text-[#6b7280]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={redo}
            title="Redo (Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z)"
            disabled={!historyFuture?.length}
          >
            <RotateCw className="h-4 w-4 text-[#6b7280]" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleZoomOut} title="Zoom out">
            <ZoomOut className="h-4 w-4 text-[#6b7280]" />
          </Button>
          <button
            type="button"
            className="px-2 h-8 rounded hover:bg-[#f9fafb] text-[#1a1a1a]"
            onClick={handleZoomReset}
            title="Reset zoom"
          >
            {getZoomPercent()}%
          </button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleZoomIn} title="Zoom in">
            <ZoomIn className="h-4 w-4 text-[#6b7280]" />
          </Button>
          <span className="ml-1 text-[10px] text-[#9ca3af] hidden sm:inline">
            {historyPast?.length ?? 0} undo · {historyFuture?.length ?? 0} redo
          </span>
        </div>
        
        {/* Action buttons */}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleLock}
          title="Lock"
        >
          <Lock className="h-4 w-4 text-[#6b7280]" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleDuplicate}
          title="Duplicate"
        >
          <Copy className="h-4 w-4 text-[#6b7280]" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleDelete}
          title="Delete"
        >
          <Trash2 className="h-4 w-4 text-[#6b7280]" />
        </Button>
      </div>
    );
  }
  
  // Default toolbar (nothing selected or non-text object selected)
  return (
    <div className="flex h-12 items-center gap-4 border-b border-[#e5e5e5] bg-white px-4">
      <div className="flex items-center gap-2 text-xs text-[#6b7280]">
        <span>Canvas:</span>
        <span className="font-medium text-[#1a1a1a]">{toolbarState.canvasWidth || 595} × {toolbarState.canvasHeight || 842}px</span>
        <span className="text-[#9ca3af]">•</span>
        <span>A4 Paper</span>
      </div>
      <div className="flex-1" />
      <div className="flex items-center gap-1 text-xs text-[#6b7280]">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={undo}
          title="Undo (Ctrl/Cmd+Z)"
          disabled={!historyPast?.length}
        >
          <RotateCcw className="h-4 w-4 text-[#6b7280]" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={redo}
          title="Redo (Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z)"
          disabled={!historyFuture?.length}
        >
          <RotateCw className="h-4 w-4 text-[#6b7280]" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleZoomOut} title="Zoom out">
          <ZoomOut className="h-4 w-4 text-[#6b7280]" />
        </Button>
        <button
          type="button"
          className="px-2 h-8 rounded hover:bg-[#f9fafb] text-[#1a1a1a]"
          onClick={handleZoomReset}
          title="Reset zoom"
        >
          {getZoomPercent()}%
        </button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleZoomIn} title="Zoom in">
          <ZoomIn className="h-4 w-4 text-[#6b7280]" />
        </Button>
        <span className="ml-1 text-[10px] text-[#9ca3af] hidden sm:inline">
          {historyPast?.length ?? 0} undo · {historyFuture?.length ?? 0} redo
        </span>
      </div>
    </div>
  );
}
