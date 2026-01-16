import { fabric } from "fabric";

export type CanvasObjectType = "text" | "image" | "shape" | "group";

export interface CanvasObject {
  id: string;
  type: CanvasObjectType;
  fabricObject: fabric.Object;
}

export interface SelectedObject {
  id: string;
  type: CanvasObjectType;
  fabricObject: fabric.Object;
}

export interface ToolbarState {
  // Text properties
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: "normal" | "bold";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline" | "line-through";
  textCase?: "none" | "uppercase" | "lowercase" | "capitalize";
  textAlign?: "left" | "center" | "right" | "justify";
  lineHeight?: number;
  fill?: string; // Text color
  
  // Image properties
  opacity?: number;
  scaleX?: number;
  scaleY?: number;
  
  // Document settings
  canvasWidth?: number;
  canvasHeight?: number;
}

export interface PDFTextItem {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  fill: string;
  transform: number[]; // PDF transformation matrix
}

export interface MergedTextItem {
  text: string;
  left: number;
  top: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  fill: string;
}

export interface PDFShapeItem {
  type: "rect" | "path";
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  transform: number[]; // PDF transformation matrix
  pathData?: string; // For path type shapes
}

export interface PDFImageItem {
  dataUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  transform: number[]; // PDF transformation matrix
}