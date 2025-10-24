import {
  Canvas,
  FabricImage,
  IText,
  FabricObject,
  Object as FabricObjectClass,
} from "fabric";

// -----------------------------------------------------------------------------
// Video helpers (Fabric.js v6 compatible)
// -----------------------------------------------------------------------------

const VIDEO_DEFAULT_WIDTH = 720;
const VIDEO_DEFAULT_HEIGHT = 1280;

const VIDEO_CUSTOM_PROPS = ["video_src", "originalVideoUrl", "isVideo"];

let isVideoSerializationInitialized = false;
let globalVideoRenderLoopId: number | null = null;
let globalVideoCanvas: Canvas | null = null;

function initializeVideoSerialization() {
  if (isVideoSerializationInitialized) return;

  const originalToObject = FabricObjectClass.prototype.toObject;

  FabricObjectClass.prototype.toObject = function (
    this: FabricObject,
    propertiesToInclude: string[] = []
  ) {
    const mergedProps = [
      ...new Set([...propertiesToInclude, ...VIDEO_CUSTOM_PROPS]),
    ];
    return originalToObject.call(this, mergedProps);
  };

  isVideoSerializationInitialized = true;
  console.log("✅ Video serialization initialized");
}

function getVideoElement(url: string, width?: number, height?: number) {
  const video = document.createElement("video");
  video.width = width || VIDEO_DEFAULT_WIDTH;
  video.height = height || VIDEO_DEFAULT_HEIGHT;
  video.muted = true;
  video.crossOrigin = "anonymous";
  video.playsInline = true;
  video.loop = true;

  const source = document.createElement("source");
  source.src = url;
  source.type = "video/mp4";
  video.appendChild(source);

  return video;
}

function startGlobalVideoRenderLoop(canvas: Canvas) {
  if (globalVideoCanvas === canvas && globalVideoRenderLoopId !== null) {
    return;
  }

  if (globalVideoRenderLoopId !== null) {
    cancelAnimationFrame(globalVideoRenderLoopId);
  }

  globalVideoCanvas = canvas;

  const render = () => {
    if (!globalVideoCanvas) return;
    globalVideoCanvas.renderAll();
    globalVideoRenderLoopId = requestAnimationFrame(render);
  };

  globalVideoRenderLoopId = requestAnimationFrame(render);
}

export function stopGlobalVideoRenderLoop() {
  if (globalVideoRenderLoopId !== null) {
    cancelAnimationFrame(globalVideoRenderLoopId);
    globalVideoRenderLoopId = null;
    globalVideoCanvas = null;
  }
}

export const addVideoToCanvas = async (
  canvas: Canvas | null,
  videoUrl: string
): Promise<FabricObject | null> => {
  if (!canvas) {
    console.error("Canvas is null. Cannot add video.");
    return null;
  }

  try {
    const videoElement = getVideoElement(videoUrl);
    const fabricVideo = new FabricImage(videoElement, {
      id: `video-${Date.now()}`,
      left: 100,
      top: 100,
    });

    (fabricVideo as any).set("video_src", videoUrl);
    (fabricVideo as any).set("originalVideoUrl", videoUrl);
    (fabricVideo as any).set("isVideo", true);

    canvas.add(fabricVideo);
    canvas.setActiveObject(fabricVideo);
    canvas.requestRenderAll();

    await videoElement.play().catch((err) => {
      console.warn("Autoplay prevented for video", err);
    });

    startGlobalVideoRenderLoop(canvas);
    console.log("🎞️ Video added to canvas:", videoUrl);
    return fabricVideo;
  } catch (error) {
    console.error("Failed to add video to canvas", error);
    return null;
  }
};

export const restoreVideosFromJSON = (canvas: Canvas, canvasData: any) => {
  if (!canvas || !canvasData || !canvasData.objects) {
    return;
  }

  const jsonObjects = canvasData.objects as any[];
  if (!Array.isArray(jsonObjects) || jsonObjects.length === 0) return;

  // Remove placeholder image objects that Fabric created for videos
  const placeholders = canvas
    .getObjects()
    .filter((obj) =>
      Boolean((obj as any).video_src || (obj as any).originalVideoUrl)
    );

  placeholders.forEach((placeholder) => {
    canvas.remove(placeholder);
  });

  let restoredCount = 0;

  jsonObjects.forEach((obj) => {
    const videoUrl = obj.video_src || obj.originalVideoUrl;
    if (!videoUrl) return;

    const videoElement = getVideoElement(videoUrl, obj.width, obj.height);

    const fabricVideo = new FabricImage(videoElement, {
      id: obj.id || `video-${Date.now()}`,
      left: obj.left ?? 0,
      top: obj.top ?? 0,
      scaleX: obj.scaleX ?? 1,
      scaleY: obj.scaleY ?? 1,
      angle: obj.angle ?? 0,
      originX: obj.originX ?? "left",
      originY: obj.originY ?? "top",
      flipX: obj.flipX ?? false,
      flipY: obj.flipY ?? false,
      opacity: obj.opacity ?? 1,
    });

    (fabricVideo as any).set("video_src", videoUrl);
    (fabricVideo as any).set(
      "originalVideoUrl",
      obj.originalVideoUrl || videoUrl
    );
    (fabricVideo as any).set("isVideo", obj.isVideo ?? true);

    if (obj.lockMovementX !== undefined)
      (fabricVideo as any).lockMovementX = obj.lockMovementX;
    if (obj.lockMovementY !== undefined)
      (fabricVideo as any).lockMovementY = obj.lockMovementY;
    if (obj.lockRotation !== undefined)
      (fabricVideo as any).lockRotation = obj.lockRotation;
    if (obj.lockScalingX !== undefined)
      (fabricVideo as any).lockScalingX = obj.lockScalingX;
    if (obj.lockScalingY !== undefined)
      (fabricVideo as any).lockScalingY = obj.lockScalingY;
    if (obj.selectable !== undefined)
      (fabricVideo as any).selectable = obj.selectable;
    if (obj.hasControls !== undefined)
      (fabricVideo as any).hasControls = obj.hasControls;
    if (obj.label !== undefined) (fabricVideo as any).label = obj.label;

    canvas.add(fabricVideo);
    fabricVideo.setCoords();

    videoElement.play().catch((err) => {
      console.warn("Autoplay prevented during restore", err);
    });

    startGlobalVideoRenderLoop(canvas);
    restoredCount += 1;
  });

  if (restoredCount > 0) {
    console.log(`🎥 Restored ${restoredCount} video object(s) from JSON.`);
    canvas.requestRenderAll();
  }
};

interface TextOptions {
  left?: number;
  top?: number;
  fontSize?: number;
  fontFamily?: string;
  fill?: string;
  padding?: number;
  textAlign?: string;
  id?: string;
  [key: string]: any;
}

export const initializeFabric = async (
  canvasEl: HTMLCanvasElement,
  containerEl: HTMLElement
) => {
  try {
    const { Canvas } = await import("fabric");

    const canvas = new Canvas(canvasEl, {
      preserveObjectStacking: true,
      isDrawingMode: false,
      renderOnAddRemove: true,
    });

    initializeVideoSerialization();

    console.log("Canvas is initialized");

    return canvas;
  } catch (e) {
    console.error("Failed to load fabric", e);
    return null;
  }
};

export const centerCanvas = (canvas: Canvas | null): void => {
  if (!canvas || !canvas.wrapperEl) return;

  const canvasWrapper = canvas.wrapperEl;

  canvasWrapper.style.width = `${canvas.width}px`;
  canvasWrapper.style.height = `${canvas.height}px`;

  canvasWrapper.style.position = "absolute";
  canvasWrapper.style.top = "50%";
  canvasWrapper.style.left = "50%";
  canvasWrapper.style.transform = "translate(-50%, -50%)";
};

export const addTextToCanvas = async (
  canvas: Canvas | null,
  text: string,
  options: TextOptions = {},
  withBackground: boolean = false
): Promise<IText | null> => {
  if (!canvas) return null;

  try {
    const defaultProps: TextOptions = {
      left: 100,
      top: 100,
      fontSize: 24,
      fontFamily: "Arial",
      fill: "#000000",
      padding: withBackground ? 10 : 0,
      textAlign: "left",
      id: `text-${Date.now()}`,
    };

    const textObj = new IText(text, {
      ...defaultProps,
      ...options,
    });

    canvas.add(textObj);
    canvas.setActiveObject(textObj);
    canvas.renderAll();

    return textObj;
  } catch (e) {
    return null;
  }
};

export const addImageToCanvas = async (
  canvas: Canvas | null,
  imageUrl: string
): Promise<FabricImage | null> => {
  if (!canvas) return null;

  try {
    let imgObj = new Image();
    imgObj.crossOrigin = "Anonymous";
    imgObj.src = imageUrl;

    return new Promise((resolve, reject) => {
      imgObj.onload = () => {
        let image = new FabricImage(imgObj, {
          crossOrigin: "anonymous",
        });
        image.set({
          id: `image-${Date.now()}`,
          top: 100,
          left: 100,
          padding: 10,
          cornerSize: 10,
        });

        const maxDimension = 400;

        if (
          image.width &&
          image.height &&
          (image.width > maxDimension || image.height > maxDimension)
        ) {
          if (image.width > image.height) {
            const scale = maxDimension / image.width;
            image.scale(scale);
          } else {
            const scale = maxDimension / image.height;
            image.scale(scale);
          }
        }

        canvas.add(image);
        canvas.setActiveObject(image);
        canvas.renderAll();
        resolve(image);
      };

      imgObj.onerror = () => {
        reject(new Error(`Failed to load image: ${imageUrl}`));
      };
    });
  } catch (error) {
    console.error("Error adding image");
    return null;
  }
};

export const deletedSelectedObject = async (
  canvas: Canvas | null
): Promise<boolean> => {
  if (!canvas) return false;

  const activeObject = canvas.getActiveObject();

  if (!activeObject) return false;

  try {
    canvas.remove(activeObject);
    canvas.discardActiveObject();
    canvas.renderAll();

    return true;
  } catch (e) {
    console.error("Error while deleting", e);
    return false;
  }
};

export const customizeBoundingBox = (canvas: Canvas | null): void => {
  if (!canvas) return;

  try {
    canvas.on("object:added", ({ target }) => {
      if (target) {
        target.set({
          borderColor: "#00ffe7",
          cornerColor: "#000000",
          cornerStrokeColor: "#00ffe7",
          cornerSize: 10,
          transparentCorners: false,
        });
      }
    });

    canvas.getObjects().forEach((obj: FabricObject) => {
      obj.set({
        borderColor: "#00ffe7",
        cornerColor: "#000000",
        cornerStrokeColor: "#00ffe7",
        cornerSize: 10,
        transparentCorners: false,
      });
    });

    canvas.renderAll();
  } catch (e) {
    console.error("Failed to customize bounding box", e);
  }
};

/**
 * Registers custom properties with Fabric.js for serialization
 */
export function registerCustomProperties() {
  // Add properties to be included in serialization by default
  const additionalProps = [
    "lockMovementX",
    "lockMovementY",
    "lockRotation",
    "lockScalingX",
    "lockScalingY",
    "selectable",
    "hasControls",
    "locked",
    "label", // Add the label property
    ...VIDEO_CUSTOM_PROPS,
  ];

  // Override toObject method to include our custom properties
  FabricObjectClass.prototype.toObject = (function (toObject) {
    return function (this: FabricObject, propertiesToInclude = []) {
      return toObject.call(this, propertiesToInclude.concat(additionalProps));
    };
  })(FabricObjectClass.prototype.toObject);
}

// Add a helper function to initialize objects with default properties
export function initializeObjectDefaults(obj: any) {
  if (!obj.hasOwnProperty("label")) {
    obj.set("label", "");
  }
  return obj;
}
