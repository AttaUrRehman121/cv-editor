"use client";

import { useEffect, useState } from "react";
import { useCanvasStore } from "@/store/canvas-store";
import { Button } from "@/components/ui/button";
import {
  Edit,
  Lock,
  Copy,
  Trash2,
  MoreHorizontal,
  MessageSquare,
  Layers,
} from "lucide-react";

export default function ContextMenu() {
  const { selectedObjects, canvas } = useCanvasStore();
  const [position, setPosition] = useState({ left: 0, top: 0, visible: false });
  
  useEffect(() => {
    if (selectedObjects.length === 0 || !canvas) {
      setPosition({ left: 0, top: 0, visible: false });
      return;
    }

    const updatePosition = () => {
      const selectedObj = selectedObjects[0]?.fabricObject;
      if (!selectedObj) {
        setPosition({ left: 0, top: 0, visible: false });
        return;
      }

      const canvasEl = canvas.getElement();
      if (!canvasEl) return;
      
      const rect = canvasEl.getBoundingClientRect();
      const objBounds = selectedObj.getBoundingRect();
      const zoom = canvas.getZoom();
      
      const left = rect.left + (selectedObj.left || 0) * zoom + (objBounds.width * zoom) / 2;
      const top = rect.top + (selectedObj.top || 0) * zoom - 70;
      
      setPosition({ left, top, visible: true });
    };

    updatePosition();
    
    // Update position on canvas events
    const handleUpdate = () => {
      updatePosition();
    };
    
    canvas.on("object:modified", handleUpdate);
    canvas.on("object:moving", handleUpdate);
    canvas.on("selection:updated", handleUpdate);
    
    return () => {
      canvas.off("object:modified", handleUpdate);
      canvas.off("object:moving", handleUpdate);
      canvas.off("selection:updated", handleUpdate);
    };
  }, [selectedObjects, canvas]);
  
  if (!position.visible || selectedObjects.length === 0) return null;
  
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
        fabricObject.clone((cloned: fabric.Object) => {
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

  const handleUngroup = () => {
    if (canvas && selectedObjects.length > 0) {
      const activeObject = canvas.getActiveObject();
      if (activeObject && activeObject.type === "group") {
        const group = activeObject as fabric.Group;
        const objects = group.getObjects();
        group.destroy();
        objects.forEach((obj) => {
          canvas.add(obj);
        });
        canvas.renderAll();
      }
    }
  };

  const selectedObj = selectedObjects[0]?.fabricObject;
  if (!selectedObj) return null;

  return (
    <div
      className="fixed z-50 flex items-center gap-1 bg-white border border-[#e5e5e5] rounded-lg shadow-lg px-2 py-1"
      style={{
        left: `${position.left}px`,
        top: `${position.top}px`,
        transform: "translateX(-50%)",
      }}
    >
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        title="Edit"
      >
        <Edit className="h-4 w-4 text-[#6b7280]" />
      </Button>
      
      {selectedObj.type === "group" && (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleUngroup}
          title="Ungroup"
        >
          <Layers className="h-4 w-4 text-[#6b7280]" />
        </Button>
      )}
      
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        title="Comment"
      >
        <MessageSquare className="h-4 w-4 text-[#6b7280]" />
      </Button>
      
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
      
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        title="More"
      >
        <MoreHorizontal className="h-4 w-4 text-[#6b7280]" />
      </Button>
    </div>
  );
}
