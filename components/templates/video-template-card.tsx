import React, { useState } from "react";
import Image from "next/image";
import { Button } from "../ui/button";
import { MoveRight, Trash2, Video } from "lucide-react";
import Link from "next/link";
import { database } from "@/appwrite";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface VideoTemplateCardProps {
  image: string;
  name?: string;
  createdAt: string;
  id: string;
  onDelete?: (id: string) => void;
}

const VideoTemplateCard = ({
  image,
  name,
  createdAt,
  id,
  onDelete,
}: VideoTemplateCardProps) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const displayImage = image || "/logo.png";
  const displayName = name || "Untitled Video";
  const createdLabel = createdAt
    ? new Date(createdAt).toLocaleDateString()
    : "Unknown";

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await database.deleteDocument(
        process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID!,
        process.env.NEXT_PUBLIC_APPWRITE_VIDEO_POST_COLLECTION_ID!,
        id
      );

      toast.success("Video template deleted successfully");

      if (onDelete) {
        onDelete(id);
      }
    } catch (error) {
      console.error("Error deleting video template:", error);
      toast.error("Failed to delete video template");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="max-w-xs overflow-hidden transition-all duration-300 hover:shadow-lg hover:scale-105">
      <div className="relative">
        <div className="aspect-ratio-4/3 w-full h-48 relative overflow-hidden">
          <Image
            src={displayImage}
            alt={displayName}
            layout="fill"
            objectFit="cover"
            className="rounded-t-lg"
          />

          <div className="absolute top-2 left-2 bg-black/60 text-white text-xs uppercase px-2 py-1 rounded-md flex items-center gap-1">
            <Video className="w-3 h-3" /> Video
          </div>

          <div className="absolute top-2 right-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  size="icon"
                  variant="destructive"
                  className="h-8 w-8 rounded-full bg-red-500/80 hover:bg-red-600 backdrop-blur-sm"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete video template?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete "{displayName}" and all
                    associated data. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDelete}
                    className="bg-red-600 hover:bg-red-700"
                    disabled={isDeleting}
                  >
                    {isDeleting ? "Deleting..." : "Delete"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        <div className="p-2 bg-gradient-to-b from-white to-gray-50">
          {displayName && (
            <h2 className="text-xl font-bold mb-1 text-gray-800 truncate">
              {displayName}
            </h2>
          )}
          <p className="text-sm text-gray-500 font-medium">
            Created: {createdLabel}
          </p>

          <Link href={`/admin/video-posts/${id}`}>
            <Button className="mt-1 w-full">
              Edit Video <MoveRight className="ml-2" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VideoTemplateCard;
