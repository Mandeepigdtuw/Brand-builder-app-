import React, { useState } from "react";
import { Check, Copy, Download, RefreshCw } from "lucide-react";
import type { BrandProfile, Campaign, CampaignShot, MediumCategory } from "../types/brand";
import { getMediumById } from "../data/mediums";
import { copyToClipboard, downloadReadyToUsePng } from "../lib/mediaUtils";
import { MediumMockup } from "./MediumMockup";

interface CampaignBoardViewProps {
  campaign: Campaign;
  brand: BrandProfile;
  onInspectShot: (shot: CampaignShot) => void;
  onRegenerateShot: (shot: CampaignShot) => void;
  onGoToStudio: () => void;
}

const FILTERS: Array<{ id: "all" | MediumCategory; label: string }> = [
  { id: "all", label: "All Mediums" },
  { id: "social", label: "Social" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "ooh", label: "Print & OOH" },
  { id: "email", label: "Email" },
];

export const CampaignBoardView: React.FC<CampaignBoardViewProps> = ({
  campaign,
  brand,
  onInspectShot,
  onRegenerateShot,
  onGoToStudio,
}) => {
  const [filter, setFilter] = useState<"all" | MediumCategory>("all");
  const [viewMode, setViewMode] = useState<"mockup" | "ready" | "artwork">("mockup");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const visibleShots = campaign.shots.filter((shot) => {
    if (filter === "all") return true;
    return getMediumById(shot.mediumId).category === filter;
  });

  const handleCopy = async (shot: CampaignShot) => {
    await copyToClipboard(shot.caption || `${shot.headline}\n${shot.subcopy}`);
    setCopiedId(shot.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleExport = async (shot: CampaignShot) => {
    if (!shot.imageUrl) return;
    setExportingId(shot.id);
    try {
      await downloadReadyToUsePng(shot, getMediumById(shot.mediumId), brand);
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] px-6 py-10">
      {/* Header & controls */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-[#E4E4E0] pb-6">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5C57]">
            <span>{brand.name}</span>
            <span aria-hidden="true">&middot;</span>
            <span className="tabular-nums">{campaign.shots.length} shots</span>
            {campaign.isSample && (
              <>
                <span aria-hidden="true">&middot;</span>
                <span>Sample showcase</span>
              </>
            )}
          </div>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-[#141413]">
            {campaign.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#5C5C57]">{campaign.artDirectionSummary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-[#EFEFEB] p-1">
            {(
              [
                { id: "mockup", label: "Mockup" },
                { id: "ready", label: "Ready PNG" },
                { id: "artwork", label: "Raw Shot" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setViewMode(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 studio-transition ${
                  viewMode === opt.id
                    ? "bg-white text-[#141413] shadow-sm"
                    : "text-[#5C5C57] hover:text-[#141413]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filter row */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEFEB] p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 studio-transition ${
                filter === f.id
                  ? "bg-white text-[#141413] shadow-sm"
                  : "text-[#5C5C57] hover:text-[#141413]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-[#5C5C57]">
          <span>Palette:</span>
          {[brand.primaryColor, brand.secondaryColor, brand.accentColor].map((hex, i) => (
            <span
              key={i}
              title={hex}
              className="inline-block h-4 w-4 rounded-sm border border-[#DCDCD5]"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      {visibleShots.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4CE] bg-white px-6 py-16 text-center">
          <h3 className="text-base font-semibold text-[#141413]">
            No shots in this medium category yet
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-[#5C5C57]">
            Head back to Studio to add more mediums and generate them with your locked brand style.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-5 rounded-lg bg-[#1F4BFF] px-4 py-2 text-xs font-semibold text-white studio-transition hover:bg-[#153AD6]"
          >
            Open Studio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
          {visibleShots.map((shot) => {
            const medium = getMediumById(shot.mediumId);
            return (
              <div key={shot.id} className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-[#141413]">
                      {medium.label}
                    </h3>
                    <p className="font-mono text-[11px] text-[#5C5C57] tabular-nums">
                      {medium.dimensionsLabel} &middot; {medium.aspectRatio}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(shot)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#5C5C57] studio-transition hover:bg-[#EFEFEB] hover:text-[#141413]"
                      title="Copy caption / message"
                      aria-label={`Copy ${medium.label} caption`}
                    >
                      {copiedId === shot.id ? (
                        <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRegenerateShot(shot)}
                      disabled={shot.status === "generating"}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#5C5C57] studio-transition hover:bg-[#EFEFEB] hover:text-[#141413] disabled:opacity-40"
                      title="Regenerate this shot"
                      aria-label={`Regenerate ${medium.label}`}
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          shot.status === "generating" ? "animate-spin" : ""
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport(shot)}
                      disabled={!shot.imageUrl || exportingId === shot.id}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E4E4E0] bg-white px-2.5 text-[11px] font-medium text-[#141413] studio-transition hover:bg-[#EFEFEB] disabled:opacity-40"
                    >
                      <Download className="h-3 w-3" />
                      PNG
                    </button>
                  </div>
                </div>

                <MediumMockup
                  shot={shot}
                  medium={medium}
                  brand={brand}
                  mode={viewMode}
                  compact={true}
                  onClick={() => onInspectShot(shot)}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
