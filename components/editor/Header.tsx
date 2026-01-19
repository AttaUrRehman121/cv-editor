"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Home, Share2, Download, RotateCcw, RotateCw } from "lucide-react";
import { useCanvasStore } from "@/store/canvas-store";

export default function Header() {
  const [title, setTitle] = useState("Untitled Design");
  const { canvas, undo, redo } = useCanvasStore();

  const handleDownloadPDF = () => {
    if (!canvas) return;
    
    // Create a data URL from the canvas
    const dataURL = canvas.toDataURL({
      format: "png",
      quality: 1,
      multiplier: 2,
    });
    
    // Create a temporary link and trigger download
    const link = document.createElement("a");
    link.download = `${title}.png`;
    link.href = dataURL;
    link.click();
  };

  const handleDownloadPNG = () => {
    if (!canvas) return;
    
    const dataURL = canvas.toDataURL({
      format: "png",
      quality: 1,
      multiplier: 2,
    });
    
    const link = document.createElement("a");
    link.download = `${title}.png`;
    link.href = dataURL;
    link.click();
  };

  const handleDownloadJPG = () => {
    if (!canvas) return;
    
    const dataURL = canvas.toDataURL({
      format: "jpeg",
      quality: 0.9,
      multiplier: 2,
    });
    
    const link = document.createElement("a");
    link.download = `${title}.jpg`;
    link.href = dataURL;
    link.click();
  };

  const handleShare = () => {
    // Placeholder for share functionality
    alert("Share functionality coming soon!");
  };

  return (
    <div className="flex h-14 items-center justify-between bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] px-6 relative z-50">
      {/* Left: Home Button */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-white hover:bg-white/20"
          onClick={() => (window.location.href = "/")}
        >
          <Home className="h-5 w-5" />
        </Button>
      </div>

      {/* Center: Editable Title */}
      <div className="flex-1 flex justify-center">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="bg-white/20 text-white placeholder-white/70 px-4 py-1.5 rounded-md text-base font-medium focus:outline-none focus:ring-2 focus:ring-white/40 focus:bg-white/30 transition-all max-w-md text-center"
          placeholder="Untitled Design"
        />
      </div>

      {/* Right: Undo/Redo + Share & Download */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-white hover:bg-white/20"
          onClick={undo}
          title="Undo (Ctrl/Cmd+Z)"
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-white hover:bg-white/20"
          onClick={redo}
          title="Redo (Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z)"
        >
          <RotateCw className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-9 text-white hover:bg-white/20 gap-2"
          onClick={handleShare}
        >
          <Share2 className="h-4 w-4" />
          <span className="hidden sm:inline">Share</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              className="h-9 bg-white text-purple-600 hover:bg-white/90 gap-2 font-medium"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Download</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={handleDownloadPDF}>
              Download as PDF
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleDownloadPNG}>
              Download as PNG
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleDownloadJPG}>
              Download as JPG
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
