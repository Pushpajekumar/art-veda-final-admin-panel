"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { database, ID, Query, storage } from "@/appwrite";
import { addVideoToCanvas } from "@/utils/fabric-utils";
import { useEditorStore } from "@/store/editor-store";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Loader2,
  Upload,
  X,
  PlusCircle,
  Trash2,
  Video as VideoIcon,
} from "lucide-react";

const VIDEOS_PER_PAGE = 12;

type VideoAsset = {
  $id: string;
  name: string;
  title?: string;
  videoUrl: string;
  fileId?: string;
};

const VideoPanel = () => {
  const { canvas } = useEditorStore();
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [videos, setVideos] = useState<VideoAsset[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);

  const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID;
  const videoCollectionId = process.env.NEXT_PUBLIC_APPWRITE_VIDEO_ID;
  const videoBucketId = process.env.NEXT_PUBLIC_VIDEO_BUCKET_ID;
  const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

  const isConfigured = useMemo(() => {
    return Boolean(
      databaseId && videoCollectionId && videoBucketId && projectId
    );
  }, [databaseId, videoCollectionId, videoBucketId, projectId]);

  const fetchVideos = useCallback(
    async (page: number = 1) => {
      if (!isConfigured) {
        console.error("Video configuration missing");
        return;
      }

      try {
        setIsLoading(true);
        const offset = (page - 1) * VIDEOS_PER_PAGE;

        const response = await database.listDocuments(
          databaseId!,
          videoCollectionId!,
          [
            Query.limit(VIDEOS_PER_PAGE),
            Query.offset(offset),
            Query.orderDesc("$createdAt"),
          ]
        );

        const formatted: VideoAsset[] = response.documents.map((doc: any) => ({
          $id: doc.$id,
          name: doc.name,
          title: doc.title,
          videoUrl: doc.videoUrl,
          fileId: doc.fileId,
        }));

        setVideos(formatted);
        setTotal(response.total);
        setTotalPages(Math.ceil(response.total / VIDEOS_PER_PAGE));
        setCurrentPage(page);
      } catch (error) {
        console.error("Failed to fetch videos", error);
        toast.error("Failed to load videos");
      } finally {
        setIsLoading(false);
      }
    },
    [databaseId, videoCollectionId, isConfigured]
  );

  useEffect(() => {
    if (!isConfigured) return;
    fetchVideos(1);
  }, [fetchVideos, isConfigured]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const resetSelectedFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setSelectedFile(null);
  };

  const handleUploadVideo = async () => {
    if (!selectedFile || !isConfigured) return;

    try {
      setIsUploading(true);

      const file = await storage.createFile(
        videoBucketId!,
        ID.unique(),
        selectedFile
      );

      const videoUrl = `https://cloud.appwrite.io/v1/storage/buckets/${videoBucketId}/files/${file.$id}/view?project=${projectId}`;

      await database.createDocument(
        databaseId!,
        videoCollectionId!,
        ID.unique(),
        {
          name: selectedFile.name,
          title: selectedFile.name,
          videoUrl,
          fileId: file.$id,
        }
      );

      toast.success("Video uploaded successfully");
      resetSelectedFile();
      fetchVideos(1);
    } catch (error) {
      console.error("Video upload failed", error);
      toast.error("Failed to upload video");
    } finally {
      setIsUploading(false);
    }
  };

  const handlePageChange = (page: number) => {
    fetchVideos(page);
  };

  const handleAddVideoToCanvas = async (videoUrl: string) => {
    if (!canvas) {
      toast.error("Canvas is not ready yet");
      return;
    }

    const result = await addVideoToCanvas(canvas, videoUrl);
    if (result) {
      toast.success("Video added to canvas");
    } else {
      toast.error("Unable to add video to canvas");
    }
  };

  const handleDeleteVideo = async (video: VideoAsset) => {
    if (!isConfigured) return;

    try {
      setDeletingVideoId(video.$id);
      await database.deleteDocument(databaseId!, videoCollectionId!, video.$id);
      if (video.fileId) {
        await storage.deleteFile(videoBucketId!, video.fileId);
      }
      toast.success("Video removed");
      fetchVideos(currentPage);
    } catch (error) {
      console.error("Failed to delete video", error);
      toast.error("Failed to delete video");
    } finally {
      setDeletingVideoId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-4 space-y-4">
        {!isConfigured ? (
          <div className="border border-dashed border-red-300 rounded-md p-4 text-sm text-red-600">
            Missing Appwrite configuration for videos. Please check environment
            variables.
          </div>
        ) : (
          <>
            <div className="space-y-4">
              <Label
                htmlFor="video-upload"
                className={`w-full flex items-center justify-center gap-2 py-3 px-4 bg-purple-600 hover:bg-purple-700 text-white rounded-md cursor-pointer h-12 font-medium transition-colors ${
                  isUploading ? "opacity-70 cursor-not-allowed" : ""
                }`}
              >
                <Upload className="w-5 h-5" />
                <span>Select Video</span>
                <Input
                  id="video-upload"
                  type="file"
                  className="hidden"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={handleFileChange}
                  disabled={isUploading}
                />
              </Label>

              {previewUrl && (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium">Selected Video</h4>
                    <button
                      className="p-1 rounded-full bg-gray-200 hover:bg-gray-300"
                      onClick={resetSelectedFile}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="relative aspect-video bg-black rounded-md overflow-hidden">
                    <video
                      src={previewUrl}
                      controls
                      className="w-full h-full"
                    />
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleUploadVideo}
                    disabled={isUploading}
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <PlusCircle className="w-4 h-4 mr-2" />
                        Upload Video
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-gray-700">
                  Your Videos
                </h4>
                {total > 0 && (
                  <span className="text-xs text-gray-500">{total} videos</span>
                )}
              </div>

              {isLoading ? (
                <div className="border p-6 flex items-center justify-center gap-3 rounded-md">
                  <Loader2 className="w-5 h-5 animate-spin text-purple-600" />
                  <p className="text-sm">Loading your videos...</p>
                </div>
              ) : videos.length > 0 ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {videos.map((video) => (
                      <div
                        key={video.$id}
                        className="border rounded-md overflow-hidden bg-white shadow-sm"
                      >
                        <div className="relative aspect-video bg-black">
                          <video
                            src={video.videoUrl}
                            className="w-full h-full object-cover"
                            controls
                          />
                          <button
                            onClick={() =>
                              handleAddVideoToCanvas(video.videoUrl)
                            }
                            className="absolute bottom-2 left-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium py-1 px-3 rounded-full shadow"
                          >
                            Add to Canvas
                          </button>
                          <button
                            onClick={() => handleDeleteVideo(video)}
                            className="absolute top-2 right-2 bg-red-500/80 hover:bg-red-600 text-white p-1 rounded-full shadow"
                            disabled={deletingVideoId === video.$id}
                          >
                            {deletingVideoId === video.$id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        <div className="p-3">
                          <p className="text-sm font-medium truncate">
                            {video.title || video.name}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            {video.videoUrl}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex flex-col items-center space-y-2">
                      <div className="text-xs text-gray-500">
                        Page {currentPage} of {totalPages}
                      </div>
                      <Pagination>
                        <PaginationContent>
                          <PaginationItem>
                            <PaginationPrevious
                              onClick={() =>
                                handlePageChange(Math.max(1, currentPage - 1))
                              }
                              className={`text-xs h-8 ${
                                currentPage === 1
                                  ? "pointer-events-none opacity-50"
                                  : "cursor-pointer"
                              }`}
                            />
                          </PaginationItem>

                          {Array.from(
                            { length: Math.min(3, totalPages) },
                            (_, i) => {
                              let pageNum;
                              if (totalPages <= 3) {
                                pageNum = i + 1;
                              } else if (currentPage <= 2) {
                                pageNum = i + 1;
                              } else if (currentPage >= totalPages - 1) {
                                pageNum = totalPages - 2 + i;
                              } else {
                                pageNum = currentPage - 1 + i;
                              }
                              return (
                                <PaginationItem key={pageNum}>
                                  <PaginationLink
                                    onClick={() => handlePageChange(pageNum)}
                                    isActive={currentPage === pageNum}
                                    className="cursor-pointer text-xs h-8 w-8"
                                  >
                                    {pageNum}
                                  </PaginationLink>
                                </PaginationItem>
                              );
                            }
                          )}

                          <PaginationItem>
                            <PaginationNext
                              onClick={() =>
                                handlePageChange(
                                  Math.min(totalPages, currentPage + 1)
                                )
                              }
                              className={`text-xs h-8 ${
                                currentPage === totalPages
                                  ? "pointer-events-none opacity-50"
                                  : "cursor-pointer"
                              }`}
                            />
                          </PaginationItem>
                        </PaginationContent>
                      </Pagination>
                    </div>
                  )}
                </div>
              ) : (
                <div className="border border-dashed border-gray-300 rounded-md p-6 text-center text-gray-500">
                  <VideoIcon className="w-8 h-8 mx-auto mb-2" />
                  <p>No videos uploaded yet</p>
                  <p className="text-xs mt-1">
                    Upload videos to use them inside your templates
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default VideoPanel;
