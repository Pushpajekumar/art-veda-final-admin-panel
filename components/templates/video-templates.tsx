"use client";

import { database, Query } from "@/appwrite";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import VideoTemplateCard from "./video-template-card";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";

const ITEMS_PER_PAGE = 12;

const VideoTemplates = () => {
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID;
  const collectionId =
    process.env.NEXT_PUBLIC_APPWRITE_VIDEO_POST_COLLECTION_ID;

  const isConfigured = useMemo(
    () => Boolean(databaseId && collectionId),
    [databaseId, collectionId]
  );

  const fetchTemplates = useCallback(
    async (page: number) => {
      if (!isConfigured) {
        setTemplates([]);
        setTotal(0);
        setTotalPages(0);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const offset = (page - 1) * ITEMS_PER_PAGE;

        const templatesData = await database.listDocuments(
          databaseId!,
          collectionId!,
          [
            Query.limit(ITEMS_PER_PAGE),
            Query.offset(offset),
            Query.orderDesc("$createdAt"),
          ]
        );

        setTemplates(templatesData.documents);
        setTotal(templatesData.total);
        setTotalPages(Math.ceil(templatesData.total / ITEMS_PER_PAGE));
      } catch (error) {
        console.error("Error fetching video templates:", error);
      } finally {
        setLoading(false);
      }
    },
    [collectionId, databaseId, isConfigured]
  );

  useEffect(() => {
    fetchTemplates(currentPage);
  }, [currentPage, fetchTemplates]);

  const handleDeleteTemplate = (deletedId: string) => {
    if (!isConfigured) return;

    const isLastItemOnPage = templates.length === 1 && currentPage > 1;
    const nextPage = isLastItemOnPage ? currentPage - 1 : currentPage;

    setTemplates((prev) =>
      prev.filter((template) => template.$id !== deletedId)
    );
    setTotal((prev) => Math.max(prev - 1, 0));

    if (isLastItemOnPage) {
      setCurrentPage(nextPage);
    } else {
      fetchTemplates(nextPage);
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const renderPaginationItems = () => {
    const items = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        items.push(
          <PaginationItem key={i}>
            <PaginationLink
              onClick={() => handlePageChange(i)}
              isActive={currentPage === i}
            >
              {i}
            </PaginationLink>
          </PaginationItem>
        );
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) {
          items.push(
            <PaginationItem key={i}>
              <PaginationLink
                onClick={() => handlePageChange(i)}
                isActive={currentPage === i}
              >
                {i}
              </PaginationLink>
            </PaginationItem>
          );
        }
        items.push(<PaginationEllipsis key="ellipsis" />);
        items.push(
          <PaginationItem key={totalPages}>
            <PaginationLink onClick={() => handlePageChange(totalPages)}>
              {totalPages}
            </PaginationLink>
          </PaginationItem>
        );
      } else if (currentPage >= totalPages - 2) {
        items.push(
          <PaginationItem key={1}>
            <PaginationLink onClick={() => handlePageChange(1)}>
              1
            </PaginationLink>
          </PaginationItem>
        );
        items.push(<PaginationEllipsis key="ellipsis" />);
        for (let i = totalPages - 3; i <= totalPages; i++) {
          items.push(
            <PaginationItem key={i}>
              <PaginationLink
                onClick={() => handlePageChange(i)}
                isActive={currentPage === i}
              >
                {i}
              </PaginationLink>
            </PaginationItem>
          );
        }
      } else {
        items.push(
          <PaginationItem key={1}>
            <PaginationLink onClick={() => handlePageChange(1)}>
              1
            </PaginationLink>
          </PaginationItem>
        );
        items.push(<PaginationEllipsis key="ellipsis1" />);
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          items.push(
            <PaginationItem key={i}>
              <PaginationLink
                onClick={() => handlePageChange(i)}
                isActive={currentPage === i}
              >
                {i}
              </PaginationLink>
            </PaginationItem>
          );
        }
        items.push(<PaginationEllipsis key="ellipsis2" />);
        items.push(
          <PaginationItem key={totalPages}>
            <PaginationLink onClick={() => handlePageChange(totalPages)}>
              {totalPages}
            </PaginationLink>
          </PaginationItem>
        );
      }
    }

    return items;
  };

  if (!isConfigured) {
    return (
      <div className="rounded-md border border-dashed border-red-300 bg-red-50 p-6 text-sm text-red-600">
        Missing Appwrite configuration for video posts. Please update the
        required environment variables.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 p-5 bg-neutral-50 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {templates.length === 0 ? (
          <div className="col-span-full text-center p-8 bg-gray-50 rounded-lg">
            <p className="text-lg text-gray-500">No video templates found</p>
            <p className="text-sm text-gray-400 mt-2">
              Create your first video template to get started
            </p>
          </div>
        ) : (
          templates.map((template) => (
            <VideoTemplateCard
              key={template.$id}
              image={template.previewImage}
              name={template.name}
              id={template.$id}
              createdAt={template.$createdAt}
              onDelete={handleDeleteTemplate}
            />
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex flex-col items-center space-y-4 pb-6">
          <div className="text-sm text-gray-600">
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
            {Math.min(currentPage * ITEMS_PER_PAGE, total)} of {total} video
            templates
          </div>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                  className={
                    currentPage === 1 ? "pointer-events-none opacity-50" : ""
                  }
                />
              </PaginationItem>

              {renderPaginationItems()}

              <PaginationItem>
                <PaginationNext
                  onClick={() =>
                    handlePageChange(Math.min(totalPages, currentPage + 1))
                  }
                  className={
                    currentPage === totalPages
                      ? "pointer-events-none opacity-50"
                      : ""
                  }
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </div>
  );
};

export default VideoTemplates;
