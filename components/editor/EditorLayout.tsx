"use client";

import Header from "./Header";
import ContextToolbar from "./ContextToolbar";
import LeftSidebar from "./LeftSidebar";
import CanvasComponent from "./CanvasComponent";
import ContextMenu from "./ContextMenu";
import PageNavigation from "./PageNavigation";

export default function EditorLayout() {
  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {/* Header - h-14 gradient */}
      <div className="relative z-50">
        <Header />
      </div>
      
      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Left Sidebar - w-20 dark with expandable panel */}
        <LeftSidebar />
        
        {/* Canvas Area */}
        <div className="flex-1 overflow-hidden relative">
          {/* Floating Context Toolbar */}
          <div className="absolute top-0 left-0 right-0 z-40 pointer-events-none">
            <div className="pointer-events-auto">
              <ContextToolbar />
            </div>
          </div>
          
          {/* Canvas Area with top padding for toolbar and dynamic bottom padding for page nav */}
          <div id="canvas-container" className="h-full pt-[64px] pb-[300px] transition-all duration-300 overflow-auto relative z-10">
          <CanvasComponent />
          </div>
          
          {/* Page Navigation at bottom */}
          <PageNavigation />
        </div>
        
        {/* Context Menu */}
        <ContextMenu />
      </div>
    </div>
  );
}
