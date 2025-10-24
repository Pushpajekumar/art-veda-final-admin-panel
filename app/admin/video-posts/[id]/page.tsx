import { database } from "@/appwrite";
import Editor from "@/components/templates/editor";
import Header from "@/components/templates/header";
import React from "react";

interface Props {
  params: Promise<{
    id: string;
  }>;
}

const page = async ({ params }: Props) => {
  const { id } = await params;

  const template = await database.getDocument(
    process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID!,
    process.env.NEXT_PUBLIC_APPWRITE_VIDEO_POST_COLLECTION_ID!,
    id
  );

  return (
    <div>
      <div>
        <Header isVideo />
      </div>
      <Editor
        canvasData={template.template}
        designId={id}
        canvasWidth={template.width}
        canvasHeight={template.height}
      />
    </div>
  );
};

export default page;
