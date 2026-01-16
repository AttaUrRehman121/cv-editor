"use client";

import { useCanvasStore } from "@/store/canvas-store";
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
  MoreHorizontal,
  Lock,
  Copy,
  Trash2,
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
  const { selectedObjects, toolbarState, updateToolbarState, canvas, removeObject } = useCanvasStore();
  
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
        fabricObject.set({
          selectable: !fabricObject.selectable,
          evented: !fabricObject.evented,
        });
      });
      canvas.renderAll();
    }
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
    </div>
  );
}
