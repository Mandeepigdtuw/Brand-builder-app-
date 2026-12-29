import React, { useEffect, useState } from "react";
import { Check, Copy, Download, RefreshCw, Wand2, X } from "lucide-react";
import type { BrandProfile, CampaignShot, OverlayPlacement } from "../types/brand";
import { getMediumById } from "../data/mediums";
import { copyToClipboard, downloadRawShot, downloadReadyToUsePng } from "../lib/mediaUtils";
import { MediumMockup } from "./MediumMockup";

interface ShotInspectorModalProps {
  shot: CampaignShot | null;
  brand: BrandProfile;
  onClose: () => void;
  onUpdateShot: (updated: CampaignShot) => void;
  onRefineShot: (shot: CampaignShot, editInstruction: string) => void;
  onRegenerateShot: (shot: CampaignShot) => void;
}

export const ShotInspectorModal: React.FC<ShotInspectorModalProps> = ({
  shot,
  brand,
  onClose,
  onUpdateShot,
  onRefineShot,
  onRegenerateShot,
}) => {
  const [previewMode, setPreviewMode] = useState<"mockup" | "ready" | "artwork">("mockup");
  const [editPrompt, setEditPrompt] = useState("");
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!shot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shot, onClose]);

  if (!shot) return null;

  const medium = getMediumById(shot.mediumId);

  const handleCopyCaption = async () => {
    await copyToClipboard(shot.caption || `${shot.headline}\n${shot.subcopy}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleExportReady = async () => {
    if (!shot.imageUrl) return;
    setExporting(true);
    try {
      await downloadReadyToUsePng(shot, medium, brand);
    } finally {
      setExporting(false);
    }
  };

  const handleSubmitRefine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPrompt.trim()) return;
    onRefineShot(shot, editPrompt.trim());
    setEditPrompt("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/65 p-4 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${medium.label} Inspector`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-[#E4E4E0] bg-[#F7F7F5] shadow-2xl lg:flex-row">
        {/* Left: Preview Stage */}
        <div className="flex flex-1 flex-col overflow-y-auto bg-[#EFEFEB] p-5 sm:p-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#141413]">{medium.label}</h2>
              <p className="font-mono text-[11px] text-[#5C5C57] tabular-nums">
                {medium.dimensionsLabel} &middot; {medium.aspectRatio}
                {shot.modelUsed ? ` · ${shot.modelUsed}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-white p-1 border border-[#E4E4E0]">
              {(
                [
                  { id: "mockup", label: "Mockup" },
                  { id: "ready", label: "Ready PNG" },
                  { id: "artwork", label: "Raw Shot" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPreviewMode(m.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 studio-transition ${
                    previewMode === m.id
                      ? "bg-[#141413] text-white"
                      : "text-[#5C5C57] hover:text-[#141413]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-[520px] flex-1 items-center justify-center">
            <div className="w-full">
              <MediumMockup shot={shot} medium={medium} brand={brand} mode={previewMode} />
            </div>
          </div>

          {shot.errorMessage && (
            <div className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
              {shot.errorMessage}
            </div>
          )}
        </div>

        {/* Right: Controls & Refinement */}
        <div className="flex w-full flex-col overflow-y-auto border-t border-[#E4E4E0] bg-white lg:w-[400px] lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between border-b border-[#EFEFEB] px-5 py-4">
            <span className="text-sm font-semibold text-[#141413]">Edit & Export</span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[#5C5C57] studio-transition hover:bg-[#EFEFEB] hover:text-[#141413]"
              aria-label="Close inspector"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 p-5">
            {/* Nano-Banana Refinement */}
            <form onSubmit={handleSubmitRefine} className="space-y-2.5">
              <label className="block text-xs font-semibold text-[#141413]">
                Refine this shot with Nano-Banana
              </label>
              <p className="text-[11px] text-[#5C5C57]">
                Describe a tweak while keeping the product, lighting, and brand palette locked.
              </p>
              <textarea
                rows={2}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                placeholder="e.g. Make shadows warmer and shift bottle slightly right"
                className="w-full resize-none rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-2 text-xs text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!editPrompt.trim() || shot.status === "generating"}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1F4BFF] px-3 py-2 text-xs font-semibold text-white studio-transition hover:bg-[#153AD6] disabled:opacity-45"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Apply Refinement
                </button>
                <button
                  type="button"
                  onClick={() => onRegenerateShot(shot)}
                  disabled={shot.status === "generating"}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E4E0] bg-white px-3 py-2 text-xs font-medium text-[#141413] studio-transition hover:bg-[#EFEFEB] disabled:opacity-45"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${shot.status === "generating" ? "animate-spin" : ""}`} />
                  Retry
                </button>
              </div>
            </form>

            <hr className="border-[#EFEFEB]" />

            {/* Live Overlay Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#141413]">Text Overlay Position</span>
                <div className="flex gap-1 rounded-md bg-[#EFEFEB] p-0.5">
                  {(["top", "bottom", "none"] as OverlayPlacement[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => onUpdateShot({ ...shot, overlayPlacement: pos })}
                      className={`rounded px-2 py-1 text-[11px] font-medium capitalize studio-transition ${
                        shot.overlayPlacement === pos
                          ? "bg-white text-[#141413] shadow-sm"
                          : "text-[#5C5C57] hover:text-[#141413]"
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-[#5C5C57]">Headline</span>
                <input
                  type="text"
                  value={shot.headline}
                  onChange={(e) => onUpdateShot({ ...shot, headline: e.target.value })}
                  className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-1.5 text-xs text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-[#5C5C57]">Subcopy</span>
                <input
                  type="text"
                  value={shot.subcopy}
                  onChange={(e) => onUpdateShot({ ...shot, subcopy: e.target.value })}
                  className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-1.5 text-xs text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-[#5C5C57]">CTA Label</span>
                <input
                  type="text"
                  value={shot.ctaText}
                  onChange={(e) => onUpdateShot({ ...shot, ctaText: e.target.value })}
                  className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-1.5 text-xs text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            <hr className="border-[#EFEFEB]" />

            {/* Ready Caption / WhatsApp Message */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#141413]">
                  {medium.category === "whatsapp" ? "WhatsApp Message Copy" : "Post Caption Copy"}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1F4BFF] hover:underline"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy text"}
                </button>
              </div>
              <textarea
                rows={4}
                value={shot.caption}
                onChange={(e) => onUpdateShot({ ...shot, caption: e.target.value })}
                className="w-full resize-none rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] p-2.5 text-xs leading-relaxed text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Export Footer */}
          <div className="flex flex-col gap-2 border-t border-[#EFEFEB] bg-[#FAF9F7] p-4">
            <button
              type="button"
              onClick={handleExportReady}
              disabled={!shot.imageUrl || exporting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#141413] px-4 py-2.5 text-xs font-semibold text-white studio-transition hover:bg-[#2C2C2A] disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? "Compositing PNG..." : `Download Ready PNG (${medium.dimensionsLabel})`}
            </button>
            <button
              type="button"
              onClick={() => downloadRawShot(shot, medium, brand.name)}
              disabled={!shot.imageUrl}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E4E4E0] bg-white px-4 py-2 text-xs font-medium text-[#141413] studio-transition hover:bg-[#EFEFEB] disabled:opacity-45"
            >
              Download Raw Generated Image
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
