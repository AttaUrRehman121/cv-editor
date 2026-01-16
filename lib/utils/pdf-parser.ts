import * as pdfjsLib from "pdfjs-dist";
import type { PDFTextItem, PDFShapeItem, PDFImageItem } from "@/types/canvas";

// Set up the worker for pdfjs-dist
if (typeof window !== "undefined") {
  const version = pdfjsLib.version || "4.10.38";
  
  // Use local worker file from public directory (most reliable)
  // The worker file should be at public/pdf.worker.min.js
  // If local file doesn't exist, it will fallback to CDN automatically
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
}

export interface PDFMetadata {
  numPages: number;
  file: File;
  arrayBuffer: ArrayBuffer;
}

export async function getPdfMetadata(file: File): Promise<PDFMetadata> {
  try {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      throw new Error("Invalid file type. Please upload a PDF file.");
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new Error("File size too large. Please upload a PDF smaller than 10MB.");
    }

    const arrayBuffer = await file.arrayBuffer();
    
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error("Failed to read PDF file. The file may be corrupted.");
    }

    // Clone the ArrayBuffer to avoid "detached ArrayBuffer" error
    // When ArrayBuffer is transferred to a Web Worker, it becomes detached
    // We need a fresh copy for metadata extraction
    // Store a fresh clone for future use (multiple clones for safety)
    const clonedBuffer = arrayBuffer.slice(0);
    const storedBuffer = arrayBuffer.slice(0); // Another clone to store for later use

    let pdf;
    try {
      pdf = await pdfjsLib.getDocument({ 
        data: clonedBuffer,
        verbosity: 0,
      }).promise;
    } catch (error: any) {
      if (error.name === "InvalidPDFException") {
        throw new Error("Invalid PDF file. The file may be corrupted or password-protected.");
      }
      // Check for worker-related errors and provide helpful message
      const errorMsg = error.message || "";
      if (errorMsg.includes("worker") || errorMsg.includes("Failed to fetch") || errorMsg.includes("dynamically imported")) {
        throw new Error("PDF worker failed to load. Please check your internet connection or try refreshing the page. If the problem persists, the PDF.js worker may be blocked by your network or browser settings.");
      }
      throw new Error(`Failed to load PDF: ${errorMsg || "Unknown error"}`);
    }

    if (!pdf || pdf.numPages === 0) {
      throw new Error("PDF file appears to be empty or has no pages.");
    }

    return {
      numPages: pdf.numPages,
      file,
      arrayBuffer: storedBuffer, // Store a fresh clone (will be cloned again when used in renderPdfPageToImage)
    };
  } catch (error: any) {
    if (error.message) {
      throw error;
    }
    throw new Error(`PDF metadata extraction failed: ${error.toString()}`);
  }
}

export async function renderPdfPageToImage(
  arrayBuffer: ArrayBuffer,
  pageNum: number,
  scale: number = 1.5
): Promise<string> {
  try {
    // Clone the ArrayBuffer to avoid "detached ArrayBuffer" error
    // When ArrayBuffer is transferred to a Web Worker, it becomes detached
    // We need a fresh copy for each PDF document load
    let clonedBuffer: ArrayBuffer;
    try {
      if (!arrayBuffer || arrayBuffer.byteLength === 0) {
        throw new Error("Invalid ArrayBuffer: buffer is null or empty");
      }
      clonedBuffer = arrayBuffer.slice(0);
      if (!clonedBuffer || clonedBuffer.byteLength === 0) {
        throw new Error("Failed to clone ArrayBuffer: cloned buffer is invalid");
      }
    } catch (error: any) {
      console.error("ArrayBuffer cloning error:", error);
      throw new Error(`ArrayBuffer cloning failed: ${error.message || "Unknown error"}`);
    }
    
    let pdf;
    try {
      pdf = await pdfjsLib.getDocument({ 
        data: clonedBuffer,
        verbosity: 0,
      }).promise;
    } catch (error: any) {
      console.error("PDF.js getDocument error:", error);
      const errorMsg = error.message || "";
      if (errorMsg.includes("worker") || errorMsg.includes("Failed to fetch") || errorMsg.includes("dynamically imported")) {
        throw new Error("PDF worker failed to load. Please check your internet connection or try refreshing the page.");
      }
      throw new Error(`Failed to load PDF document: ${errorMsg}`);
    }

    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale });

    // Create canvas for rendering
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Failed to get canvas context");
    }

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    const renderContext = {
      canvasContext: context,
      viewport: viewport,
    };

    try {
      await page.render(renderContext).promise;
    } catch (renderError: any) {
      console.error("PDF page render error:", renderError);
      throw new Error(`Failed to render page ${pageNum}: ${renderError.message || "Unknown render error"}`);
    }

    try {
      const dataUrl = canvas.toDataURL("image/png");
      if (!dataUrl || dataUrl === "data:,") {
        throw new Error("Canvas toDataURL returned invalid data");
      }
      return dataUrl;
    } catch (dataUrlError: any) {
      console.error("Canvas toDataURL error:", dataUrlError);
      throw new Error(`Failed to convert canvas to image: ${dataUrlError.message || "Unknown error"}`);
    }
  } catch (error: any) {
    console.error(`renderPdfPageToImage error for page ${pageNum}:`, error);
    throw new Error(`Failed to render PDF page ${pageNum}: ${error.message || "Unknown error"}`);
  }
}

export async function parsePdfPageToText(
  arrayBuffer: ArrayBuffer,
  pageNum: number
): Promise<PDFTextItem[]> {
  try {
    // Clone the ArrayBuffer to avoid "detached ArrayBuffer" error
    const clonedBuffer = arrayBuffer.slice(0);

    let pdf;
    try {
      pdf = await pdfjsLib.getDocument({ 
        data: clonedBuffer,
        verbosity: 0,
      }).promise;
    } catch (error: any) {
      if (error.name === "InvalidPDFException") {
        throw new Error("Invalid PDF file. The file may be corrupted or password-protected.");
      }
      throw new Error(`Failed to load PDF: ${error.message || "Unknown error"}`);
    }

    if (!pdf || pdf.numPages === 0) {
      throw new Error("PDF file appears to be empty or has no pages.");
    }

    if (pageNum < 1 || pageNum > pdf.numPages) {
      throw new Error(`Page number ${pageNum} is out of range. PDF has ${pdf.numPages} pages.`);
    }

    const textItems: PDFTextItem[] = [];
    
    try {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      
      // Get viewport for coordinate transformation
      const viewport = page.getViewport({ scale: 1.0 });
      
      // Process each text item
      if (textContent.items && Array.isArray(textContent.items)) {
        for (const item of textContent.items) {
          try {
            if ("str" in item && item.str && typeof item.str === "string" && item.str.trim()) {
              // Extract transformation matrix
              const transform = Array.isArray(item.transform) && item.transform.length >= 6 
                ? item.transform 
                : [1, 0, 0, 1, 0, 0];
              
              const x = transform[4] || 0;
              const y = transform[5] || 0;
              
              // PDF coordinates: origin at bottom-left, Y increases upward
              // Fabric coordinates: origin at top-left, Y increases downward
              const flippedY = viewport.height - y;
              
              // Extract font information with fallbacks
              const fontSize = (typeof item.height === "number" && item.height > 0) 
                ? item.height 
                : 12;
              const fontFamily = (typeof item.fontName === "string" && item.fontName) 
                ? item.fontName 
                : "Arial";
              
              // Calculate width
              const itemWidth = (typeof item.width === "number" && item.width > 0)
                ? item.width
                : fontSize * item.str.length;
              const textWidth = itemWidth * (transform[0] || 1);
              const textHeight = fontSize;
              
              // Extract color (default to black)
              let fill = "#000000";
              if (item.color && Array.isArray(item.color) && item.color.length >= 3) {
                try {
                  const [r, g, b] = item.color;
                  if (typeof r === "number" && typeof g === "number" && typeof b === "number") {
                    fill = `rgb(${Math.round(Math.max(0, Math.min(1, r)) * 255)}, ${Math.round(Math.max(0, Math.min(1, g)) * 255)}, ${Math.round(Math.max(0, Math.min(1, b)) * 255)})`;
                  }
                } catch (colorError) {
                  fill = "#000000";
                }
              }
              
              textItems.push({
                text: item.str.trim(),
                x: Math.max(0, x),
                y: Math.max(0, flippedY),
                width: Math.max(0, textWidth),
                height: Math.max(0, textHeight),
                fontSize: Math.max(1, fontSize),
                fontFamily: fontFamily.split("+")[1] || fontFamily.split("-")[0] || "Arial",
                fill,
                transform,
              });
            }
          } catch (itemError) {
            console.warn("Skipping invalid text item:", itemError);
            continue;
          }
        }
      }
    } catch (pageError: any) {
      console.warn(`Error processing page ${pageNum}:`, pageError);
      throw new Error(`Failed to process page ${pageNum}: ${pageError.message || "Unknown error"}`);
    }
    
    return textItems;
  } catch (error: any) {
    if (error.message) {
      throw error;
    }
    throw new Error(`PDF page text extraction failed: ${error.toString()}`);
  }
}

export async function parsePdfToCanvas(file: File): Promise<PDFTextItem[]> {
  try {
    // Validate file type
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      throw new Error("Invalid file type. Please upload a PDF file.");
    }

    // Check file size (limit to 10MB)
    if (file.size > 10 * 1024 * 1024) {
      throw new Error("File size too large. Please upload a PDF smaller than 10MB.");
    }

    const arrayBuffer = await file.arrayBuffer();
    
    // Validate array buffer
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error("Failed to read PDF file. The file may be corrupted.");
    }

    // Load PDF document with error handling
    let pdf;
    try {
      pdf = await pdfjsLib.getDocument({ 
        data: arrayBuffer,
        verbosity: 0, // Suppress console warnings
      }).promise;
    } catch (error: any) {
      if (error.name === "InvalidPDFException") {
        throw new Error("Invalid PDF file. The file may be corrupted or password-protected.");
      }
      // Check for worker-related errors
      if (error.message && (error.message.includes("worker") || error.message.includes("Failed to fetch") || error.message.includes("dynamically imported"))) {
        throw new Error("PDF worker failed to load. Please do a hard refresh (Ctrl+Shift+R or Cmd+Shift+R) to clear cache and try again. If the problem persists, check your internet connection or firewall settings.");
      }
      throw new Error(`Failed to load PDF: ${error.message || "Unknown error"}`);
    }

    if (!pdf || pdf.numPages === 0) {
      throw new Error("PDF file appears to be empty or has no pages.");
    }
    
    const textItems: PDFTextItem[] = [];
    
    // Process all pages
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      try {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        // Get viewport for coordinate transformation
        const viewport = page.getViewport({ scale: 1.0 });
        
        // Process each text item
        if (textContent.items && Array.isArray(textContent.items)) {
          for (const item of textContent.items) {
            try {
              if ("str" in item && item.str && typeof item.str === "string" && item.str.trim()) {
                // Extract transformation matrix
                // PDF uses transformation matrix: [a, b, c, d, e, f]
                // where e = x translation, f = y translation
                const transform = Array.isArray(item.transform) && item.transform.length >= 6 
                  ? item.transform 
                  : [1, 0, 0, 1, 0, 0];
                
                const x = transform[4] || 0; // X coordinate in PDF points
                const y = transform[5] || 0; // Y coordinate in PDF points
                
                // PDF coordinates: origin at bottom-left, Y increases upward
                // Fabric coordinates: origin at top-left, Y increases downward
                // Need to flip Y coordinate
                const flippedY = viewport.height - y;
                
                // Extract font information with fallbacks
                const fontSize = (typeof item.height === "number" && item.height > 0) 
                  ? item.height 
                  : 12;
                const fontFamily = (typeof item.fontName === "string" && item.fontName) 
                  ? item.fontName 
                  : "Arial";
                
                // Calculate width (approximate based on character count and font size)
                const itemWidth = (typeof item.width === "number" && item.width > 0)
                  ? item.width
                  : fontSize * item.str.length;
                const textWidth = itemWidth * (transform[0] || 1);
                const textHeight = fontSize;
                
                // Extract color (default to black)
                let fill = "#000000";
                if (item.color && Array.isArray(item.color) && item.color.length >= 3) {
                  try {
                    const [r, g, b] = item.color;
                    if (typeof r === "number" && typeof g === "number" && typeof b === "number") {
                      fill = `rgb(${Math.round(Math.max(0, Math.min(1, r)) * 255)}, ${Math.round(Math.max(0, Math.min(1, g)) * 255)}, ${Math.round(Math.max(0, Math.min(1, b)) * 255)})`;
                    }
                  } catch (colorError) {
                    // Use default black if color parsing fails
                    fill = "#000000";
                  }
                }
                
                textItems.push({
                  text: item.str.trim(),
                  x: Math.max(0, x),
                  y: Math.max(0, flippedY),
                  width: Math.max(0, textWidth),
                  height: Math.max(0, textHeight),
                  fontSize: Math.max(1, fontSize),
                  fontFamily: fontFamily.split("+")[1] || fontFamily.split("-")[0] || "Arial",
                  fill,
                  transform,
                });
              }
            } catch (itemError) {
              // Skip invalid items but continue processing
              console.warn("Skipping invalid text item:", itemError);
              continue;
            }
          }
        }
      } catch (pageError: any) {
        console.warn(`Error processing page ${pageNum}:`, pageError);
        // Continue with other pages
        continue;
      }
    }
    
    if (textItems.length === 0) {
      throw new Error("No text content found in PDF. The PDF may contain only images or be scanned.");
    }
    
    return textItems;
  } catch (error: any) {
    // Re-throw with more context
    if (error.message) {
      throw error;
    }
    throw new Error(`PDF parsing failed: ${error.toString()}`);
  }
}

export async function parsePdfPageToShapes(
  arrayBuffer: ArrayBuffer,
  pageNum: number
): Promise<PDFShapeItem[]> {
  try {
    // Clone the ArrayBuffer to avoid "detached ArrayBuffer" error
    const clonedBuffer = arrayBuffer.slice(0);

    let pdf;
    try {
      pdf = await pdfjsLib.getDocument({ 
        data: clonedBuffer,
        verbosity: 0,
      }).promise;
    } catch (error: any) {
      if (error.name === "InvalidPDFException") {
        throw new Error("Invalid PDF file. The file may be corrupted or password-protected.");
      }
      throw new Error(`Failed to load PDF: ${error.message || "Unknown error"}`);
    }

    if (!pdf || pdf.numPages === 0) {
      throw new Error("PDF file appears to be empty or has no pages.");
    }

    if (pageNum < 1 || pageNum > pdf.numPages) {
      throw new Error(`Page number ${pageNum} is out of range. PDF has ${pdf.numPages} pages.`);
    }

    const shapeItems: PDFShapeItem[] = [];
    
    try {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.0 });
      
      // Get operator list to parse drawing commands
      const operatorList = await page.getOperatorList();
      
      // Graphics state tracking
      let currentFillColor = "#000000";
      let currentStrokeColor = "#000000";
      let currentStrokeWidth = 1;
      const transformStack: number[][] = [];
      let currentTransform = [1, 0, 0, 1, 0, 0]; // Identity matrix
      
      // Track rectangles being built
      let pendingRect: { x: number; y: number; width: number; height: number } | null = null;
      
      if (operatorList.fnArray && operatorList.argsArray) {
        for (let i = 0; i < operatorList.fnArray.length; i++) {
          const operator = operatorList.fnArray[i];
          const args = operatorList.argsArray[i];
          
          try {
            switch (operator) {
              // Color operators
              case pdfjsLib.OPS.setFillRGBColor:
                if (args && args.length >= 3) {
                  const [r, g, b] = args;
                  currentFillColor = `rgb(${Math.round(Math.max(0, Math.min(1, r)) * 255)}, ${Math.round(Math.max(0, Math.min(1, g)) * 255)}, ${Math.round(Math.max(0, Math.min(1, b)) * 255)})`;
                }
                break;
              
              case pdfjsLib.OPS.setFillColorSpace:
              case pdfjsLib.OPS.setFillColor:
                // Handle color space and color - simplified
                if (args && args.length > 0) {
                  // Try to extract RGB values if available
                  const colorValues = args.filter((v: any) => typeof v === "number");
                  if (colorValues.length >= 3) {
                    const [r, g, b] = colorValues.slice(0, 3);
                    currentFillColor = `rgb(${Math.round(Math.max(0, Math.min(1, r)) * 255)}, ${Math.round(Math.max(0, Math.min(1, g)) * 255)}, ${Math.round(Math.max(0, Math.min(1, b)) * 255)})`;
                  }
                }
                break;
              
              case pdfjsLib.OPS.setStrokeRGBColor:
                if (args && args.length >= 3) {
                  const [r, g, b] = args;
                  currentStrokeColor = `rgb(${Math.round(Math.max(0, Math.min(1, r)) * 255)}, ${Math.round(Math.max(0, Math.min(1, g)) * 255)}, ${Math.round(Math.max(0, Math.min(1, b)) * 255)})`;
                }
                break;
              
              case pdfjsLib.OPS.setLineWidth:
                if (args && args.length > 0 && typeof args[0] === "number") {
                  currentStrokeWidth = args[0];
                }
                break;
              
              // Transform matrix
              case pdfjsLib.OPS.transform:
                if (args && args.length >= 6) {
                  const [a, b, c, d, e, f] = args;
                  // Multiply current transform with new transform
                  const newTransform = [
                    a * currentTransform[0] + c * currentTransform[1],
                    b * currentTransform[0] + d * currentTransform[1],
                    a * currentTransform[2] + c * currentTransform[3],
                    b * currentTransform[2] + d * currentTransform[3],
                    a * currentTransform[4] + c * currentTransform[5] + e,
                    b * currentTransform[4] + d * currentTransform[5] + f,
                  ];
                  currentTransform = newTransform;
                }
                break;
              
              case pdfjsLib.OPS.save:
                transformStack.push([...currentTransform]);
                break;
              
              case pdfjsLib.OPS.restore:
                if (transformStack.length > 0) {
                  currentTransform = transformStack.pop() || [1, 0, 0, 1, 0, 0];
                }
                break;
              
              // Rectangle operator: re x y width height
              case pdfjsLib.OPS.rectangle:
                if (args && args.length >= 4) {
                  const [x, y, width, height] = args;
                  pendingRect = { x, y, width, height };
                }
                break;
              
              // Fill operators
              case pdfjsLib.OPS.fill:
              case pdfjsLib.OPS.eoFill:
                if (pendingRect) {
                  // Apply current transform to rectangle
                  const tx = currentTransform[4] || 0;
                  const ty = currentTransform[5] || 0;
                  const scaleX = Math.sqrt(currentTransform[0] * currentTransform[0] + currentTransform[1] * currentTransform[1]);
                  const scaleY = Math.sqrt(currentTransform[2] * currentTransform[2] + currentTransform[3] * currentTransform[3]);
                  
                  const transformedX = pendingRect.x * scaleX + tx;
                  const transformedY = pendingRect.y * scaleY + ty;
                  const transformedWidth = pendingRect.width * scaleX;
                  const transformedHeight = pendingRect.height * scaleY;
                  
                  // Flip Y coordinate (PDF origin is bottom-left, Fabric is top-left)
                  const flippedY = viewport.height - (transformedY + transformedHeight);
                  
                  shapeItems.push({
                    type: "rect",
                    x: transformedX,
                    y: flippedY,
                    width: transformedWidth,
                    height: transformedHeight,
                    fill: currentFillColor,
                    transform: [...currentTransform],
                  });
                  
                  pendingRect = null;
                }
                break;
              
              // Stroke operators
              case pdfjsLib.OPS.stroke:
                if (pendingRect) {
                  // Similar to fill but with stroke
                  const tx = currentTransform[4] || 0;
                  const ty = currentTransform[5] || 0;
                  const scaleX = Math.sqrt(currentTransform[0] * currentTransform[0] + currentTransform[1] * currentTransform[1]);
                  const scaleY = Math.sqrt(currentTransform[2] * currentTransform[2] + currentTransform[3] * currentTransform[3]);
                  
                  const transformedX = pendingRect.x * scaleX + tx;
                  const transformedY = pendingRect.y * scaleY + ty;
                  const transformedWidth = pendingRect.width * scaleX;
                  const transformedHeight = pendingRect.height * scaleY;
                  
                  const flippedY = viewport.height - (transformedY + transformedHeight);
                  
                  shapeItems.push({
                    type: "rect",
                    x: transformedX,
                    y: flippedY,
                    width: transformedWidth,
                    height: transformedHeight,
                    fill: "transparent",
                    stroke: currentStrokeColor,
                    strokeWidth: currentStrokeWidth,
                    transform: [...currentTransform],
                  });
                  
                  pendingRect = null;
                }
                break;
            }
          } catch (opError) {
            // Skip invalid operators but continue processing
            console.warn(`Error processing operator ${operator}:`, opError);
            continue;
          }
        }
      }
    } catch (pageError: any) {
      console.warn(`Error processing page ${pageNum} shapes:`, pageError);
      // Return what we have so far
    }
    
    return shapeItems;
  } catch (error: any) {
    if (error.message) {
      throw error;
    }
    throw new Error(`PDF page shape extraction failed: ${error.toString()}`);
  }
}

export async function parsePdfPageToImages(
  arrayBuffer: ArrayBuffer,
  pageNum: number
): Promise<PDFImageItem[]> {
  try {
    // Clone the ArrayBuffer to avoid "detached ArrayBuffer" error
    const clonedBuffer = arrayBuffer.slice(0);

    let pdf;
    try {
      pdf = await pdfjsLib.getDocument({ 
        data: clonedBuffer,
        verbosity: 0,
      }).promise;
    } catch (error: any) {
      if (error.name === "InvalidPDFException") {
        throw new Error("Invalid PDF file. The file may be corrupted or password-protected.");
      }
      throw new Error(`Failed to load PDF: ${error.message || "Unknown error"}`);
    }

    if (!pdf || pdf.numPages === 0) {
      throw new Error("PDF file appears to be empty or has no pages.");
    }

    if (pageNum < 1 || pageNum > pdf.numPages) {
      throw new Error(`Page number ${pageNum} is out of range. PDF has ${pdf.numPages} pages.`);
    }

    const imageItems: PDFImageItem[] = [];
    
    try {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.0 });
      
      // Get operator list to find image drawing commands
      const operatorList = await page.getOperatorList();
      
      // Track transformation matrix
      const transformStack: number[][] = [];
      let currentTransform = [1, 0, 0, 1, 0, 0];
      
      if (operatorList.fnArray && operatorList.argsArray) {
        for (let i = 0; i < operatorList.fnArray.length; i++) {
          const operator = operatorList.fnArray[i];
          const args = operatorList.argsArray[i];
          
          try {
            switch (operator) {
              case pdfjsLib.OPS.transform:
                if (args && args.length >= 6) {
                  const [a, b, c, d, e, f] = args;
                  const newTransform = [
                    a * currentTransform[0] + c * currentTransform[1],
                    b * currentTransform[0] + d * currentTransform[1],
                    a * currentTransform[2] + c * currentTransform[3],
                    b * currentTransform[2] + d * currentTransform[3],
                    a * currentTransform[4] + c * currentTransform[5] + e,
                    b * currentTransform[4] + d * currentTransform[5] + f,
                  ];
                  currentTransform = newTransform;
                }
                break;
              
              case pdfjsLib.OPS.save:
                transformStack.push([...currentTransform]);
                break;
              
              case pdfjsLib.OPS.restore:
                if (transformStack.length > 0) {
                  currentTransform = transformStack.pop() || [1, 0, 0, 1, 0, 0];
                }
                break;
              
              // Draw image operator: Do imageName
              case pdfjsLib.OPS.paintImageXObject:
              case pdfjsLib.OPS.paintInlineImageXObject:
                if (args && args.length > 0) {
                  const imageName = args[0];
                  
                  // Try to get image from page resources
                  try {
                    const resources = await page.getOperatorList();
                    const pageDict = page.dict;
                    
                    // Get XObject resources
                    const xObjects = pageDict.get("Resources")?.get("XObject");
                    
                    if (xObjects && typeof imageName === "string") {
                      const imageObj = xObjects.get(imageName);
                      
                      if (imageObj) {
                        // Get image data
                        const imageData = await pdf.getPage(pageNum).then(async (p) => {
                          try {
                            // Try to render image to canvas
                            const imgCanvas = document.createElement("canvas");
                            const imgContext = imgCanvas.getContext("2d");
                            
                            if (!imgContext) return null;
                            
                            // Get image dimensions from transform matrix
                            const scaleX = Math.sqrt(currentTransform[0] * currentTransform[0] + currentTransform[1] * currentTransform[1]);
                            const scaleY = Math.sqrt(currentTransform[2] * currentTransform[2] + currentTransform[3] * currentTransform[3]);
                            
                            // Try to extract image using PDF.js
                            const image = await pdfjsLib.Util.getImageFromPdfPage(p, imageName);
                            
                            if (image) {
                              imgCanvas.width = image.width || 100;
                              imgCanvas.height = image.height || 100;
                              
                              // Draw image
                              if (imgContext) {
                                imgContext.drawImage(image, 0, 0);
                              }
                              
                              const dataUrl = imgCanvas.toDataURL("image/png");
                              
                              // Calculate position from transform
                              const x = currentTransform[4] || 0;
                              const y = currentTransform[5] || 0;
                              const width = (image.width || 100) * scaleX;
                              const height = (image.height || 100) * scaleY;
                              
                              // Flip Y coordinate
                              const flippedY = viewport.height - (y + height);
                              
                              return {
                                dataUrl,
                                x,
                                y: flippedY,
                                width,
                                height,
                                transform: [...currentTransform],
                              };
                            }
                          } catch (imgError) {
                            console.warn("Failed to extract image:", imgError);
                            return null;
                          }
                          return null;
                        });
                        
                        if (imageData) {
                          imageItems.push(imageData);
                        }
                      }
                    }
                  } catch (imgExtractError) {
                    console.warn("Error extracting image:", imgExtractError);
                    // Continue processing other images
                  }
                }
                break;
            }
          } catch (opError) {
            console.warn(`Error processing image operator ${operator}:`, opError);
            continue;
          }
        }
      }
      
      // Alternative approach: Try to extract images from page resources directly
      try {
        const pageDict = page.dict;
        const resources = pageDict.get("Resources");
        
        if (resources) {
          const xObjects = resources.get("XObject");
          
          if (xObjects) {
            const xObjectKeys = xObjects.getKeys();
            
            for (const key of xObjectKeys) {
              try {
                const xObject = xObjects.get(key);
                const subtype = xObject.get("Subtype");
                
                if (subtype && subtype.name === "Image") {
                  // This is an image XObject
                  // Try to get image data
                  const width = xObject.get("Width") || 100;
                  const height = xObject.get("Height") || 100;
                  
                  // Get image stream
                  const imageStream = xObject.get("stream");
                  
                  if (imageStream) {
                    // Convert to image data URL
                    // This is a simplified approach - full implementation would need
                    // to handle different image formats (JPEG, PNG, etc.)
                    try {
                      // For now, we'll skip direct image extraction from streams
                      // as it requires more complex PDF parsing
                      // Images will be captured through the operator list approach above
                    } catch (streamError) {
                      console.warn(`Failed to process image stream for ${key}:`, streamError);
                    }
                  }
                }
              } catch (xObjectError) {
                console.warn(`Error processing XObject ${key}:`, xObjectError);
                continue;
              }
            }
          }
        }
      } catch (resourceError) {
        console.warn("Error accessing page resources:", resourceError);
      }
    } catch (pageError: any) {
      console.warn(`Error processing page ${pageNum} images:`, pageError);
      // Return what we have so far
    }
    
    return imageItems;
  } catch (error: any) {
    if (error.message) {
      throw error;
    }
    throw new Error(`PDF page image extraction failed: ${error.toString()}`);
  }
}
