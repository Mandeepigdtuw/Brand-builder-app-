import React from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import type { Campaign } from "../types/brand";
import { getMediumById } from "../data/mediums";

interface GalleryViewProps {
  campaigns: Campaign[];
  activeCampaignId: string;
  onSelectCampaign: (id: string) => void;
  onCreateNew: () => void;
  onDuplicate: (campaign: Campaign) => void;
  onDelete: (id: string) => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  campaigns,
  activeCampaignId,
  onSelectCampaign,
  onCreateNew,
  onDuplicate,
  onDelete,
}) => {
  return (
    <div className="mx-auto max-w-[1280px] px-6 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#5C5C57]">Saved Work</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#141413]">
            Campaigns
          </h1>
          <p className="mt-1.5 text-sm text-[#5C5C57]">
            Switch between campaigns stored locally in your browser or start a fresh concept.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1F4BFF] px-4 py-2 text-xs font-semibold text-white studio-transition hover:bg-[#153AD6] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Campaign
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {campaigns.map((camp) => {
          const isActive = camp.id === activeCampaignId;
          const previewImages = camp.shots.filter((s) => Boolean(s.imageUrl)).slice(0, 3);
          const dateLabel = new Date(camp.updatedAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });

          return (
            <div
              key={camp.id}
              className={`flex flex-col overflow-hidden rounded-xl border bg-white studio-transition ${
                isActive ? "border-[#1F4BFF]" : "border-[#E4E4E0] hover:border-[#B8B8B0]"
              }`}
            >
              {/* Thumbnail triptych */}
              <button
                type="button"
                onClick={() => onSelectCampaign(camp.id)}
                className="grid aspect-[16/10] w-full grid-cols-3 gap-0.5 bg-[#E4E4E0] text-left"
              >
                {[0, 1, 2].map((idx) => {
                  const shot = previewImages[idx];
                  return (
                    <div key={idx} className="relative h-full w-full overflow-hidden bg-[#EFEFEB]">
                      {shot?.imageUrl ? (
                        <img
                          src={shot.imageUrl}
                          alt={getMediumById(shot.mediumId).label}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-[#5C5C57]">
                          {idx === 0 ? "Empty" : ""}
                        </div>
                      )}
                    </div>
                  );
                })}
              </button>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center gap-2 text-[11px] text-[#5C5C57]">
                  <span className="tabular-nums">{camp.shots.length} shots</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{dateLabel}</span>
                  {camp.isSample && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span>Sample</span>
                    </>
                  )}
                </div>

                <h3 className="mt-1.5 truncate text-base font-semibold text-[#141413]">
                  {camp.title}
                </h3>
                <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-[#5C5C57]">
                  {camp.goal}
                </p>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#EFEFEB] pt-3.5">
                  <button
                    type="button"
                    onClick={() => onSelectCampaign(camp.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold studio-transition whitespace-nowrap shrink-0 ${
                      isActive
                        ? "bg-[#1F4BFF]/10 text-[#1F4BFF]"
                        : "bg-[#141413] text-white hover:bg-[#2C2C2A]"
                    }`}
                  >
                    {isActive ? "Active Campaign" : "Open Campaign"}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicate(camp)}
                      className="rounded-md p-2 text-[#5C5C57] studio-transition hover:bg-[#EFEFEB] hover:text-[#141413]"
                      title="Duplicate campaign"
                      aria-label={`Duplicate ${camp.title}`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {campaigns.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDelete(camp.id)}
                        className="rounded-md p-2 text-[#5C5C57] studio-transition hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                        title="Delete campaign"
                        aria-label={`Delete ${camp.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
