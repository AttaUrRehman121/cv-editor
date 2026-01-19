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
  const [activeAction, setActiveAction] = useState<
    "edit" | "comment" | "lock" | "duplicate" | "delete" | "more" | null
  >(null);
  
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
      setActiveAction("lock");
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

  const handleEdit = () => {
    if (!canvas || selectedObjects.length === 0) return;
    const target = selectedObjects[0].fabricObject as any;
    if (target && (target.type === "textbox" || target.type === "text" || target.type === "i-text")) {
      canvas.setActiveObject(target);
      if (typeof target.enterEditing === "function") {
        target.enterEditing();
        if (typeof target.selectAll === "function") {
          target.selectAll();
        }
      }
      canvas.requestRenderAll();
      setActiveAction("edit");
    }
  };

  const handleComment = () => {
    if (!canvas || selectedObjects.length === 0) return;
    const target = selectedObjects[0].fabricObject as any;
    const current = target?.comment || "";
    const next = window.prompt("Add a comment for this element:", current);
    if (next === null) return;
    target.comment = next.trim();
    canvas.requestRenderAll();
    setActiveAction(next.trim() ? "comment" : null);
  };

  const selectedObj = selectedObjects[0]?.fabricObject;
  if (!selectedObj) return null;

  const isLocked = !!(selectedObj as any).locked;
  const hasComment = !!(selectedObj as any).comment;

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
        className={`h-8 w-8 ${activeAction === "edit" ? "bg-[#eef2ff]" : ""}`}
        title="Edit"
        onClick={handleEdit}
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
        className={`h-8 w-8 ${hasComment || activeAction === "comment" ? "bg-[#eef2ff]" : ""}`}
        title="Comment"
        onClick={handleComment}
      >
        <MessageSquare className="h-4 w-4 text-[#6b7280]" />
      </Button>
      
      <Button
        variant="ghost"
        size="icon"
        className={`h-8 w-8 ${isLocked || activeAction === "lock" ? "bg-[#eef2ff]" : ""}`}
        onClick={handleLock}
        title="Lock"
      >
        <Lock className="h-4 w-4 text-[#6b7280]" />
      </Button>
      
      <Button
        variant="ghost"
        size="icon"
        className={`h-8 w-8 ${activeAction === "duplicate" ? "bg-[#eef2ff]" : ""}`}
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
