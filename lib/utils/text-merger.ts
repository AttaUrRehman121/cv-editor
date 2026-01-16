import { fabric } from "fabric";
import type { PDFTextItem, MergedTextItem } from "@/types/canvas";

/**
 * Merges nearby text items that are likely part of the same word or sentence
 * @param items Array of PDF text items
 * @param yThreshold Maximum Y difference to consider items on the same line (default: 5px)
 * @param xThreshold Maximum X gap to merge horizontally adjacent items (default: fontSize * 0.5)
 * @returns Array of merged text items ready to be converted to Fabric objects
 */
export function mergeNearbyTextItems(
  items: PDFTextItem[],
  yThreshold: number = 5,
  xThreshold?: number
): MergedTextItem[] {
  if (items.length === 0) return [];
  
  // Sort items by Y coordinate (top to bottom), then by X (left to right)
  const sortedItems = [...items].sort((a, b) => {
    if (Math.abs(a.y - b.y) > yThreshold) {
      return a.y - b.y; // Different lines: sort by Y
    }
    return a.x - b.x; // Same line: sort by X
  });
  
  const merged: MergedTextItem[] = [];
  let currentGroup: PDFTextItem[] = [];
  
  for (let i = 0; i < sortedItems.length; i++) {
    const item = sortedItems[i];
    
    if (currentGroup.length === 0) {
      // Start a new group
      currentGroup = [item];
    } else {
      const lastItem = currentGroup[currentGroup.length - 1];
      const yDiff = Math.abs(item.y - lastItem.y);
      const xGap = item.x - (lastItem.x + lastItem.width);
      const threshold = xThreshold ?? (lastItem.fontSize * 0.5);
      
      // Check if item belongs to current group
      // Same line (Y within threshold) and close horizontally (X gap within threshold)
      if (yDiff <= yThreshold && xGap <= threshold && xGap >= -threshold) {
        currentGroup.push(item);
      } else {
        // Finish current group and start a new one
        merged.push(mergeGroup(currentGroup));
        currentGroup = [item];
      }
    }
  }
  
  // Don't forget the last group
  if (currentGroup.length > 0) {
    merged.push(mergeGroup(currentGroup));
  }
  
  return merged;
}

/**
 * Merges a group of text items into a single merged item
 */
function mergeGroup(items: PDFTextItem[]): MergedTextItem {
  if (items.length === 1) {
    const item = items[0];
    return {
      text: item.text,
      left: item.x,
      top: item.y,
      width: item.width,
      height: item.height,
      fontSize: item.fontSize,
      fontFamily: item.fontFamily,
      fill: item.fill,
    };
  }
  
  // Combine text with appropriate spacing
  const combinedText = items.map(item => item.text).join(" ");
  
  // Calculate bounding box
  const minX = Math.min(...items.map(item => item.x));
  const maxX = Math.max(...items.map(item => item.x + item.width));
  const minY = Math.min(...items.map(item => item.y));
  const maxY = Math.max(...items.map(item => item.y + item.height));
  
  // Use properties from first item (most common case)
  const firstItem = items[0];
  
  return {
    text: combinedText,
    left: minX,
    top: minY,
    width: maxX - minX,
    height: maxY - minY,
    fontSize: firstItem.fontSize,
    fontFamily: firstItem.fontFamily,
    fill: firstItem.fill,
  };
}

/**
 * Converts merged text items to Fabric.js Textbox objects
 */
export function createFabricTextboxesFromMerged(
  mergedItems: MergedTextItem[]
): fabric.Textbox[] {
  return mergedItems.map((item) => {
    const textbox = new fabric.Textbox(item.text, {
      left: item.left,
      top: item.top,
      width: item.width || 200, // Default width if not specified
      fontSize: item.fontSize,
      fontFamily: item.fontFamily,
      fill: item.fill,
      textAlign: "left",
      editable: true,
      selectable: true,
      evented: true,
      hasControls: true,
      hasBorders: true,
      lockMovementX: false,
      lockMovementY: false,
      // Lock vertical scaling - only allow width adjustment
      lockScalingY: true,
      lockScalingFlip: true,
      // Prevent rotation for text
      lockRotation: false,
      borderColor: "#6366f1", // Canva purple for text
      cornerStrokeColor: "#6366f1",
      splitByGrapheme: true, // Better text editing
    });
    
    return textbox;
  });
}
