"use client";

import React, { useMemo, useState } from "react";
import { MessageCircle, Instagram, Plus, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ID } from "appwrite";
import { database } from "@/appwrite";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

const videoPostTypes = [
  {
    name: "Vertical Story",
    icon: MessageCircle,
    width: 1080,
    height: 1920,
  },
  {
    name: "Square Feed",
    icon: Instagram,
    width: 1080,
    height: 1080,
  },
];

const VideoTypeOfPost = () => {
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID;
  const collectionId =
    process.env.NEXT_PUBLIC_APPWRITE_VIDEO_POST_COLLECTION_ID;

  const isConfigured = useMemo(
    () => Boolean(databaseId && collectionId),
    [databaseId, collectionId]
  );

  const handleSelectType = (type: (typeof videoPostTypes)[0]) => {
    setSelectedType(type.name);
  };

  const handleCreateVideoPost = async () => {
    if (!selectedType) return;
    if (!isConfigured) {
      toast.error("Video post collection is not configured");
      return;
    }
    setIsLoading(true);

    try {
      const postType = videoPostTypes.find(
        (type) => type.name === selectedType
      );
      if (!postType) return;

      const template = await database.createDocument(
        databaseId!,
        collectionId!,
        ID.unique(),
        {
          width: postType.width,
          height: postType.height,
          name: `${selectedType} Video`,
          template: JSON.stringify({ objects: [], background: "#ffffff" }),
        }
      );

      toast.success("Video post created successfully");
      setSelectedType(null);
      router.push(
        `/admin/video-posts/${template.$id}?width=${postType.width}&height=${postType.height}`
      );
    } catch (error) {
      console.error("Error creating video post:", error);
      toast.error("Failed to create video post");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mb-6 bg-white p-5 rounded-md">
      <p className="font-semibold text-xl mb-3 flex items-center gap-2">
        <Video className="w-5 h-5" /> Select the type of video post
      </p>
      {!isConfigured && (
        <div className="mb-4 rounded-md border border-dashed border-red-300 bg-red-50 p-3 text-sm text-red-600">
          Missing Appwrite video post configuration. Please update the
          environment variables.
        </div>
      )}
      <div className="flex flex-col items-center">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 max-w-3xl">
          {videoPostTypes.map((type) => {
            const IconComponent = type.icon;
            return (
              <div
                key={type.name}
                className={`border rounded-md p-3 flex flex-col items-center cursor-pointer transition-all ${
                  selectedType === type.name
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300"
                } ${!isConfigured ? "pointer-events-none opacity-50" : ""}`}
                onClick={() => isConfigured && handleSelectType(type)}
              >
                <div className="mb-2">
                  <IconComponent size={24} />
                </div>
                <span className="text-sm text-center">{type.name}</span>
                <span className="text-xs text-gray-500">
                  {type.width}×{type.height}
                </span>
                <span className="text-xs text-gray-400 mt-1">
                  {type.height > type.width ? "Portrait" : "Square"}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex justify-center mt-4">
          <Button
            onClick={handleCreateVideoPost}
            disabled={!selectedType || isLoading || !isConfigured}
            isLoading={isLoading}
            className="bg-blue-500 text-white hover:bg-blue-600"
          >
            {isLoading ? (
              "Creating..."
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Create Video Post
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default VideoTypeOfPost;
