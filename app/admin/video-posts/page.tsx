import VideoTemplates from "@/components/templates/video-templates";
import VideoTypeOfPost from "@/components/templates/video-type-of-post";
import React from "react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const page = () => {
  return (
    <div>
      <VideoTypeOfPost />
      <div className="">
        <VideoTemplates />
      </div>
    </div>
  );
};

export default page;
