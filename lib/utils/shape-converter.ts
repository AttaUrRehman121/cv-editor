import { fabric } from "fabric";
import type { PDFShapeItem } from "@/types/canvas";

/**
 * Convert PDF shape items to Fabric.js Rect objects
 */
export function createFabricRectsFromShapes(
  shapeItems: PDFShapeItem[],
  scaleX: number = 1,
  scaleY: number = 1,
  offsetX: number = 0,
  offsetY: number = 0
): fabric.Rect[] {
  return shapeItems
    .filter((item) => item.type === "rect")
    .map((item) => {
      const rect = new fabric.Rect({
        left: item.x * scaleX + offsetX,
        top: item.y * scaleY + offsetY,
        width: item.width * scaleX,
        height: item.height * scaleY,
        fill: item.fill || "transparent",
        stroke: item.stroke,
        strokeWidth: (item.strokeWidth || 0) * Math.min(scaleX, scaleY),
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockMovementX: false,
        lockMovementY: false,
        borderColor: "#6366f1",
        cornerStrokeColor: "#6366f1",
      });
      
      return rect;
    });
}

/**
 * Convert PDF path items to Fabric.js Path objects
 * Note: This is a simplified implementation. Complex paths may need additional processing.
 */
export function createFabricPathsFromShapes(
  shapeItems: PDFShapeItem[],
  scaleX: number = 1,
  scaleY: number = 1,
  offsetX: number = 0,
  offsetY: number = 0
): fabric.Path[] {
  return shapeItems
    .filter((item) => item.type === "path" && item.pathData)
    .map((item) => {
      try {
        // Parse SVG path data and scale it
        // This is a simplified approach - full implementation would need
        // to properly parse and transform the path data
        const path = new fabric.Path(item.pathData, {
          left: item.x * scaleX + offsetX,
          top: item.y * scaleY + offsetY,
          fill: item.fill || "transparent",
          stroke: item.stroke,
          strokeWidth: (item.strokeWidth || 0) * Math.min(scaleX, scaleY),
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
          borderColor: "#6366f1",
          cornerStrokeColor: "#6366f1",
        });
        
        // Scale the path
        path.scaleX = scaleX;
        path.scaleY = scaleY;
        
        return path;
      } catch (error) {
        console.warn("Failed to create path from shape item:", error);
        return null;
      }
    })
    .filter((path): path is fabric.Path => path !== null);
}

/**
 * Convert all PDF shape items to Fabric.js objects (both rects and paths)
 */
export function createFabricObjectsFromShapes(
  shapeItems: PDFShapeItem[],
  scaleX: number = 1,
  scaleY: number = 1,
  offsetX: number = 0,
  offsetY: number = 0
): fabric.Object[] {
  const rects = createFabricRectsFromShapes(shapeItems, scaleX, scaleY, offsetX, offsetY);
  const paths = createFabricPathsFromShapes(shapeItems, scaleX, scaleY, offsetX, offsetY);
  
  return [...rects, ...paths];
}
