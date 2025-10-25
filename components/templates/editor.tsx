"use client";

import { useEditorStore } from "@/store/editor-store"; // editor state management
import { restoreVideosFromJSON } from "@/utils/fabric-utils"; // helper to restore video objects after load
import React, { useCallback, useEffect, useRef } from "react";
import Canvas from "./canvas"; // Canvas component (contains actual <canvas> and init logic)
import { useRouter } from "next/navigation";
import Sidebar from "./sidebar";
import Properties from "./properties";

interface EditorProops {
  canvasData: string;
  designId: string | null;
  canvasWidth: number;
  canvasHeight: number;
  isFrame?: boolean;
}

const Editor = ({
  canvasData,
  designId,
  canvasWidth,
  canvasHeight,
  isFrame = false,
}: EditorProops) => {
  // Local UI state
  const [loading, setLoading] = React.useState(true); // overall loading flag
  const [error, setError] = React.useState<string | null>(null); // error store
  const [loadingAttempt, setLoadingAttempt] = React.useState(false); // ensures we don't attempt load repeatedly
  const router = useRouter();
  const [displayScale, setDisplayScale] = React.useState(1.5);

  // Editor store values and actions (from central state)
  const {
    canvas,
    setDesignId,
    resetStore,
    setName,
    setShowProperties,
    showProperties,
    isEditing,
    setIsFrame,
  } = useEditorStore();

  // Use a ref to track if we've already loaded the design to prevent repeated loads
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    // Reset the store
    resetStore();

    // Set the design id
    if (designId) {
      setDesignId(designId);
    }

    // Set if this is a frame
    setIsFrame(isFrame);

    return () => {
      resetStore();
    };
  }, [resetStore, setDesignId, setIsFrame, designId, isFrame]);

  useEffect(() => {
    setLoadingAttempt(false);
    setError(null);
  }, [designId]);

  useEffect(() => {
    if (loading && !canvas && designId) {
      const timer = setTimeout(() => {
        if (loading) {
          console.log("Loading canvas data...");
          setLoading(false);
        }
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [loading, canvas, designId]);

  // New effect: determine displayScale based on presence of video objects in canvasData.
  // If any object looks like a video (isVideo flag or common video src fields or type === 'video'),
  // use 0.7, otherwise use the usual 1.5.
  useEffect(() => {
    try {
      const parsed =
        typeof canvasData === "string" && canvasData ? JSON.parse(canvasData) : canvasData;

      const hasVideo =
        !!(
          parsed &&
          parsed.objects &&
          Array.isArray(parsed.objects) &&
          parsed.objects.some((o: any) => {
            if (!o) return false;
            return (
              o.isVideo === true ||
              o.type === "video" ||
              !!(o.video_src || o.originalVideoUrl || o.videoSrc || o.src)
            );
          })
        );

      setDisplayScale(hasVideo ? 0.7 : 1.5);
    } catch (e) {
      // If parse fails, fallback to default
      setDisplayScale(1.5);
    }
  }, [canvasData]);

  const loadDesign = useCallback(async () => {
    if (!canvas || !designId || loadingAttempt || hasLoadedRef.current) return;

    try {
      setLoading(true);
      setLoadingAttempt(true);
      hasLoadedRef.current = true;

      const design = canvasData;

      if (design) {
        // Set a default name (can be replaced with real name extraction)
        setName("Design Name");

        // Ensure the store has the design id
        setDesignId(designId);

        try {
          if (design) {
            // Clear canvas before loading new content
            canvas.clear();

            // Increase internal resolution for higher quality rendering/export
            const scaledWidth = canvasWidth * displayScale;
            const scaledHeight = canvasHeight * displayScale;

            if (canvasWidth && canvasHeight) {
              // Enable better DPI handling if Fabric supports it
              canvas.enableRetinaScaling = true;
              canvas.setDimensions({
                width: scaledWidth,
                height: scaledHeight,
              });

              console.log("Canvas dimensions set with retina scaling");
            }

            // Parse JSON if needed
            const canvasData =
              typeof design === "string" ? JSON.parse(design) : design;

            const hasObjects =
              canvasData.objects && canvasData.objects.length > 0;

            // Apply background if provided otherwise set white background
            if (canvasData.background) {
              canvas.backgroundColor = canvasData.background;
            } else {
              canvas.backgroundColor = "#ffffff";
            }

            // If there are no objects, render and exit early
            if (!hasObjects) {
              canvas.renderAll();
              return true;
            }

            // Load the JSON into the fabric canvas; callback runs once loaded
            canvas.loadFromJSON(design, () => {
              // After load, iterate over objects to adjust display properties
              canvas.getObjects().forEach((obj) => {
                // Apply scaling for display to match internal resolution
                obj.scale(displayScale);
                obj.setCoords();

                // Improve rendering settings for image objects
                if (obj.type === "image") {
                  console.log("Object is image 🟢🟡🔵🔴");
                  obj.set({
                    // Attempt to enable smoother image rendering in canvas
                    imageSmoothing: true,
                    // Mark object dirty to force re-render if needed
                    dirty: true,
                  });
                }
                //Video rendering handled separately
                if ((obj as any).isVideo) {

                  // support multiple field names found in serialized objects
                  const videoSrc =
                    (obj as any).video_src ||
                    (obj as any).originalVideoUrl ||
                    (obj as any).videoSrc ||
                    (obj as any).src ||
                    null;

                  const videoEl = document.createElement("video");
                  videoEl.muted = true;
                  videoEl.loop = true;
                  videoEl.autoplay = true;
                  videoEl.playsInline = true;
                  videoEl.crossOrigin = (obj as any).crossOrigin || "anonymous";

                  // prefer direct src assignment (simpler than creating <source>)
                  if (videoSrc) {
                    videoEl.src = videoSrc;
                  }

                  // preserve id if present
                  if ((obj as any).id) videoEl.id = (obj as any).id;

                  // pick Fabric constructor (FabricImage from some builds or fallback to fabric.Image)
                  const FabricImageCtor =
                    (fabric as any).FabricImage || (fabric as any).Image;

                  // compute a sensible width/height for the video object on the canvas
                  const scaledWidth =
                    typeof (obj as any).getScaledWidth === "function"
                      ? (obj as any).getScaledWidth()
                      : ((obj as any).width || videoEl.width) *
                        ((obj as any).scaleX || 1);
                  const scaledHeight =
                    typeof (obj as any).getScaledHeight === "function"
                      ? (obj as any).getScaledHeight()
                      : ((obj as any).height || videoEl.height) *
                        ((obj as any).scaleY || 1);

                  if (scaledWidth) videoEl.width = Math.round(scaledWidth);
                  if (scaledHeight) videoEl.height = Math.round(scaledHeight);

                  const options: any = {
                    width: scaledWidth,
                    height: scaledHeight,
                    left: (obj as any).left,
                    top: (obj as any).top,
                    originX: (obj as any).originX,
                    originY: (obj as any).originY,
                    angle: (obj as any).angle,
                    scaleX: (obj as any).scaleX,
                    scaleY: (obj as any).scaleY,
                    flipX: (obj as any).flipX,
                    flipY: (obj as any).flipY,
                    opacity: (obj as any).opacity,
                    objectCaching: false, // live video should not be cached
                    selectable:
                      (obj as any).selectable !== undefined
                        ? (obj as any).selectable
                        : true,
                  };

                  // remember z-index and replace placeholder with live video Fabric image
                  const idx = canvas.getObjects().indexOf(obj);
                  canvas.remove(obj);

                  let vidObj: any;
                  try {
                    vidObj = new FabricImageCtor(videoEl, options);
                  } catch (e) {
                    vidObj = new (fabric as any).Image(videoEl, options);
                  }

                  // copy custom properties from original object (keep flags like isVideo, video_src, etc.)
                  try {
                    Object.keys(obj).forEach((k) => {
                      if (k in vidObj) return;
                      (vidObj as any)[k] = (obj as any)[k];
                    });
                  } catch (e) {
                    /* ignore copy errors */
                  }

                  if (idx >= 0) {
                    canvas.insertAt(vidObj, idx, true);
                  } else {
                    canvas.add(vidObj);
                  }

                  // ensure compatibility with any code expecting getElement/getSrc
                  (vidObj as any).getElement = () => videoEl;
                  (vidObj as any).isVideo = true;
                  (vidObj as any).getSrc = () =>
                    videoEl.currentSrc || videoEl.src || videoSrc;

                  // attempt play (may be blocked until user interaction)
                  videoEl.play().catch(() => {
                    /* autoplay blocked — will start on user interaction */
                  });

                  canvas.requestRenderAll();
                  vidObj.setCoords();
                }

                // Reapply locking properties if they were present
                if (obj.lockMovementX) obj.lockMovementX = true;
                if (obj.lockMovementY) obj.lockMovementY = true;
                if (obj.lockRotation) obj.lockRotation = true;
                if (obj.lockScalingX) obj.lockScalingX = true;
                if (obj.lockScalingY) obj.lockScalingY = true;
                if (obj.hasOwnProperty("selectable"))
                  obj.selectable = obj.selectable;
              });

              // Restore any video elements that require special handling
              restoreVideosFromJSON(canvas, canvasData);

              // Final render and zoom to the display scale for crispness
              canvas.renderAll();
              canvas.setZoom(displayScale);
            });
          } else {
            // Fallback: no design provided but canvas exists
            console.log("no canvas data");
            canvas.clear();
            canvas.enableRetinaScaling = true;
            canvas.setDimensions({
              width: canvasWidth * 1,
              height: canvasHeight * 1,
            });
            canvas.backgroundColor = "#ffffff";
            canvas.renderAll();
          }
        } catch (e) {
          // Error during parsing/loading JSON
          console.error("Error loading canvas", e);
          setError("Error loading canvas");
        } finally {
          setLoading(false);
        }
      } else {
        // No design at all - reset canvas to defaults
        console.log("no design data");
        canvas.clear();
        console.log(canvasWidth, canvasHeight, "canvasWidth canvasHeight");
        canvas.enableRetinaScaling = true;
        canvas.setDimensions({
          width: canvasWidth * 1,
          height: canvasHeight * 1,
        });
        console.log("canvas dimensions set with retina scaling");
        canvas.backgroundColor = "#ffffff";
        console.log(canvas, "canvas");
        canvas.renderAll();
      }
    } catch (e) {
      // Top-level failure to load design
      console.error("Failed to load design", e);
      setError("failed to load design");
      setLoading(false);
    }
  }, [
    canvas,
    designId,
    loadingAttempt,
    setDesignId,
    setName,
    canvasData,
    canvasWidth,
    canvasHeight,
    displayScale,
  ]);

  /*
    Effect: Trigger loadDesign when canvas and designId become available.
    - Guarded by loadingAttempt and hasLoadedRef to avoid duplicate loads.
    - If no designId is present, a placeholder router reference is left (no navigation here).
  */
  useEffect(() => {
    if (designId && canvas && !loadingAttempt && !hasLoadedRef.current) {
      loadDesign();
    } else if (!designId) {
      router;
    }
  }, [canvas, designId, loadDesign, loadingAttempt, router]);

  /*
    Effect: Register Fabric canvas event listeners:
    - selection:created / selection:updated -> show properties panel when an object is selected
    - selection:cleared -> hide properties panel
    - object:added -> ensure default label exists for new objects and apply image quality flags
    - Cleans up event listeners on unmount or canvas change
  */
  useEffect(() => {
    if (!canvas) return;

    const handleSelectionCreated = () => {
      const activeObject = canvas.getActiveObject();

      console.log(activeObject, "activeObject");

      if (activeObject) {
        setShowProperties(true);
      }
    };

    const handleSelectionCleared = () => {
      setShowProperties(false);
    };

    // Ensure newly added objects get a default label & image objects get quality flags
    const handleObjectAdded = (e: any) => {
      const obj = e.target;
      if (obj && !obj.hasOwnProperty("label")) {
        obj.set("label", "");
      }

      // For image objects, set higher quality rendering and request re-render
      if (obj.type === "image") {
        obj.set({
          imageSmoothing: true,
          dirty: true,
        });

        canvas.requestRenderAll();
      }
    };

    // Attach listeners
    canvas.on("selection:created", handleSelectionCreated);
    canvas.on("selection:updated", handleSelectionCreated);
    canvas.on("selection:cleared", handleSelectionCleared);
    canvas.on("object:added", handleObjectAdded);

    // Detach listeners on cleanup
    return () => {
      canvas.off("selection:created", handleSelectionCreated);
      canvas.off("selection:updated", handleSelectionCreated);
      canvas.off("selection:cleared", handleSelectionCleared);
      canvas.off("object:added", handleObjectAdded);
    };
  }, [canvas, setShowProperties]);

  /*
    JSX Render:
    - Top-level layout: sidebar (if editing), main canvas area, and properties drawer (if shown)
    - Canvas component is responsible for rendering the actual canvas element and initialization
  */
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <div className="flex flex-1 overflow-hidden">
        {isEditing && <Sidebar />}

        <div className="flex-1 flex flex-col overflow-hidden relative">
          <div className="flex-1 overflow-hidden bg-[#f0f0f0] flex items-center justify-center">
            <Canvas />
          </div>
        </div>
      </div>
      {showProperties && isEditing && <Properties />}
    </div>
  );
};

export default Editor;
