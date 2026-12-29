import React, { useState } from "react";
import {
  Bookmark,
  CheckCheck,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Send,
  Share2,
  ThumbsUp,
} from "lucide-react";
import type { BrandProfile, CampaignShot, MediumPreset } from "../types/brand";

interface MediumMockupProps {
  shot: CampaignShot;
  medium: MediumPreset;
  brand: BrandProfile;
  mode: "mockup" | "artwork" | "ready";
  compact?: boolean;
  onClick?: () => void;
}

function formatWhatsAppText(text: string): React.ReactNode {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const parts = line.split(/(\*[^*]+\*)/g);
    return (
      <span key={i} className="block min-h-[0.75em]">
        {parts.map((part, j) => {
          if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
            return (
              <strong key={j} className="font-semibold text-[#111B21]">
                {part.slice(1, -1)}
              </strong>
            );
          }
          return <React.Fragment key={j}>{part}</React.Fragment>;
        })}
      </span>
    );
  });
}

function getAspectClass(ratio: MediumPreset["aspectRatio"]): string {
  switch (ratio) {
    case "4:5":
      return "aspect-[4/5]";
    case "9:16":
      return "aspect-[9/16]";
    case "4:3":
      return "aspect-[4/3]";
    case "3:4":
      return "aspect-[3/4]";
    case "16:9":
      return "aspect-[16/9]";
    case "3:2":
      return "aspect-[3/2]";
    default:
      return "aspect-square";
  }
}

export const ArtworkSurface: React.FC<{
  shot: CampaignShot;
  medium: MediumPreset;
  brand: BrandProfile;
  showOverlay: boolean;
  compact?: boolean;
  roundedClass?: string;
}> = ({ shot, medium, brand, showOverlay, compact = false, roundedClass = "rounded-lg" }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const hasImage = Boolean(shot.imageUrl) && !imgFailed;
  const isTop = shot.overlayPlacement === "top";
  const shouldOverlay = showOverlay && shot.overlayPlacement !== "none";
  const isWide = medium.width / medium.height >= 1.35;

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#EFEFEB] ${getAspectClass(
        medium.aspectRatio
      )} ${roundedClass}`}
    >
      {hasImage ? (
        <img
          src={shot.imageUrl}
          alt={`${brand.name} — ${medium.label}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center"
          style={{
            background: `linear-gradient(135deg, ${brand.secondaryColor || "#EFEFEB"} 0%, #E6E6E0 100%)`,
          }}
        >
          {shot.status === "generating" ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-[#1F4BFF]" />
              <p className="text-xs font-medium text-[#141413]">Generating {medium.label}...</p>
            </>
          ) : shot.status === "error" ? (
            <>
              <ImageIcon className="h-6 w-6 text-[#B91C1C]" />
              <p className="max-w-[220px] text-xs font-medium text-[#991B1B]">
                {shot.errorMessage || "Generation failed. Retry this shot."}
              </p>
            </>
          ) : (
            <>
              <ImageIcon className="h-6 w-6 text-[#5C5C57]" />
              <p className="text-xs text-[#5C5C57]">{medium.label} artwork pending</p>
            </>
          )}
        </div>
      )}

      {shot.status === "generating" && hasImage && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#141413]/45 backdrop-blur-[2px]">
          <Loader2 className="h-6 w-6 animate-spin text-white" />
          <span className="text-xs font-medium text-white">Refining shot...</span>
        </div>
      )}

      {shouldOverlay && hasImage && (
        <>
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: isTop
                ? "linear-gradient(to bottom, rgba(18,18,17,0.74) 0%, rgba(18,18,17,0.28) 50%, rgba(18,18,17,0) 80%)"
                : "linear-gradient(to top, rgba(18,18,17,0.78) 0%, rgba(18,18,17,0.32) 48%, rgba(18,18,17,0) 78%)",
            }}
          />
          <div
            className={`absolute inset-x-0 flex flex-col text-white ${
              isTop ? "top-0" : "bottom-0"
            } ${compact ? "p-3.5" : "p-6"}`}
          >
            <div className={isWide ? "max-w-[60%]" : "max-w-full"}>
              {brand.name && (
                <div
                  className={`font-semibold tracking-[0.14em] text-white/90 ${
                    compact ? "mb-1 text-[9px]" : "mb-1.5 text-[11px]"
                  }`}
                >
                  {brand.name.toUpperCase()}
                </div>
              )}
              {shot.headline && (
                <h4
                  className={`font-serif font-semibold leading-[1.08] text-white ${
                    compact ? "text-base" : "text-2xl sm:text-3xl"
                  }`}
                >
                  {shot.headline}
                </h4>
              )}
              {shot.subcopy && (
                <p
                  className={`mt-1.5 leading-snug text-white/90 ${
                    compact ? "line-clamp-2 text-[10px]" : "text-sm"
                  }`}
                >
                  {shot.subcopy}
                </p>
              )}
              {shot.ctaText && (
                <span
                  className={`mt-3 inline-flex w-fit items-center rounded-md font-semibold text-white ${
                    compact ? "px-2 py-1 text-[9px]" : "px-3.5 py-1.5 text-xs"
                  }`}
                  style={{ backgroundColor: brand.accentColor || "#1F4BFF" }}
                >
                  {shot.ctaText}
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const MediumMockup: React.FC<MediumMockupProps> = ({
  shot,
  medium,
  brand,
  mode,
  compact = false,
  onClick,
}) => {
  const clickableClass = onClick
    ? "cursor-pointer studio-transition hover:border-[#B8B8B0] focus-visible:outline-2 focus-visible:outline-offset-2"
    : "";

  if (mode === "artwork") {
    return (
      <div
        onClick={onClick}
        className={`overflow-hidden rounded-xl border border-[#E4E4E0] bg-white p-2 ${clickableClass}`}
      >
        <ArtworkSurface
          shot={shot}
          medium={medium}
          brand={brand}
          showOverlay={false}
          compact={compact}
          roundedClass="rounded-lg"
        />
      </div>
    );
  }

  if (mode === "ready") {
    return (
      <div
        onClick={onClick}
        className={`overflow-hidden rounded-xl border border-[#E4E4E0] bg-white p-2 ${clickableClass}`}
      >
        <ArtworkSurface
          shot={shot}
          medium={medium}
          brand={brand}
          showOverlay={true}
          compact={compact}
          roundedClass="rounded-lg"
        />
      </div>
    );
  }

  // Authentic medium-specific mockups
  if (medium.id === "whatsapp_broadcast") {
    return (
      <div
        onClick={onClick}
        className={`overflow-hidden rounded-xl border border-[#E4E4E0] bg-[#ECE5DD] ${clickableClass}`}
      >
        {/* WhatsApp top bar */}
        <div className="flex items-center gap-2.5 bg-[#075E54] px-3.5 py-2.5 text-white">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
            style={{ backgroundColor: brand.accentColor || "#1F4BFF" }}
          >
            {(brand.name || "B").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold leading-tight">{brand.name || "Brand"}</div>
            <div className="truncate text-[10px] text-white/80">Official Business Account</div>
          </div>
        </div>

        {/* Message bubble */}
        <div className={compact ? "p-3" : "p-5"}>
          <div className="max-w-[92%] rounded-xl rounded-tl-none bg-white p-2 shadow-sm">
            <ArtworkSurface
              shot={shot}
              medium={medium}
              brand={brand}
              showOverlay={shot.overlayPlacement !== "none"}
              compact={true}
              roundedClass="rounded-lg"
            />
            <div className={`px-1.5 pt-2.5 text-[#111B21] ${compact ? "text-[11px] leading-relaxed" : "text-[13px] leading-relaxed"}`}>
              <div className={compact ? "line-clamp-5" : ""}>
                {formatWhatsAppText(shot.caption || shot.subcopy || shot.headline)}
              </div>
              <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-[#667781]">
                <span className="tabular-nums">09:42</span>
                <CheckCheck className="h-3.5 w-3.5 text-[#53BDEB]" />
              </div>
            </div>
            {shot.ctaText && (
              <div className="mt-1.5 border-t border-[#EFEFEB] py-2 text-center text-xs font-semibold text-[#027EB5]">
                {shot.ctaText}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (medium.id === "whatsapp_status" || medium.id === "instagram_story") {
    const isWA = medium.id === "whatsapp_status";
    return (
      <div
        onClick={onClick}
        className={`relative mx-auto w-full max-w-[340px] overflow-hidden rounded-[22px] border border-[#2C2C2A] bg-[#141413] p-1.5 ${clickableClass}`}
      >
        <div className="relative overflow-hidden rounded-[17px]">
          <ArtworkSurface
            shot={shot}
            medium={medium}
            brand={brand}
            showOverlay={true}
            compact={compact}
            roundedClass="rounded-[17px]"
          />

          {/* Top story progress chrome */}
          <div className="pointer-events-none absolute inset-x-0 top-0 p-3">
            <div className="mb-2 flex gap-1">
              <div className="h-0.5 flex-1 rounded-full bg-white" />
              <div className="h-0.5 flex-1 rounded-full bg-white/40" />
              <div className="h-0.5 flex-1 rounded-full bg-white/40" />
            </div>
            <div className="flex items-center gap-2 text-white drop-shadow">
              <div
                className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold"
                style={{ backgroundColor: brand.accentColor || "#1F4BFF" }}
              >
                {(brand.name || "B").slice(0, 1).toUpperCase()}
              </div>
              <span className="truncate text-[11px] font-semibold">
                {isWA ? brand.name : brand.handle || brand.name}
              </span>
              <span className="text-[10px] text-white/75">2m</span>
            </div>
          </div>

          {/* Bottom reply chrome */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3">
            <div className="flex items-center justify-center rounded-full border border-white/35 bg-black/25 px-3 py-1.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">
              {isWA ? "Reply to status" : "Send message"}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (medium.id === "instagram_post") {
    return (
      <div
        onClick={onClick}
        className={`overflow-hidden rounded-xl border border-[#E4E4E0] bg-white ${clickableClass}`}
      >
        {/* IG Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
              style={{ backgroundColor: brand.accentColor || "#1F4BFF" }}
            >
              {(brand.name || "B").slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[#141413]">
                {brand.handle || brand.name}
              </div>
              <div className="truncate text-[10px] text-[#5C5C57]">{brand.industry}</div>
            </div>
          </div>
          <MoreHorizontal className="h-4 w-4 text-[#5C5C57]" />
        </div>

        <ArtworkSurface
          shot={shot}
          medium={medium}
          brand={brand}
          showOverlay={true}
          compact={compact}
          roundedClass="rounded-none"
        />

        {/* IG Actions & Caption */}
        <div className="px-3.5 py-2.5">
          <div className="mb-2 flex items-center justify-between text-[#141413]">
            <div className="flex items-center gap-3.5">
              <Heart className="h-4 w-4" />
              <MessageCircle className="h-4 w-4" />
              <Send className="h-4 w-4" />
            </div>
            <Bookmark className="h-4 w-4" />
          </div>
          <p className={`text-[#141413] ${compact ? "line-clamp-2 text-[11px]" : "text-xs leading-relaxed"}`}>
            <span className="mr-1.5 font-semibold">{(brand.handle || brand.name).replace(/^@/, "")}</span>
            {shot.caption || shot.subcopy}
          </p>
        </div>
      </div>
    );
  }

  if (medium.id === "outdoor_billboard") {
    return (
      <div
        onClick={onClick}
        className={`overflow-hidden rounded-xl border border-[#E4E4E0] bg-[#E8E8E3] p-3 sm:p-4 ${clickableClass}`}
      >
        <div className="overflow-hidden rounded-md border-[6px] border-[#1E1E1C] bg-[#1E1E1C] shadow-md">
          <ArtworkSurface
            shot={shot}
            medium={medium}
            brand={brand}
            showOverlay={true}
            compact={compact}
            roundedClass="rounded-none"
          />
        </div>
        <div className="mx-auto flex w-28 justify-between px-4">
          <div className="h-3 w-2.5 bg-[#363632]" />
          <div className="h-3 w-2.5 bg-[#363632]" />
        </div>
        <div className="mx-auto h-1.5 w-36 rounded-full bg-[#C9C9C2]" />
      </div>
    );
  }

  if (medium.id === "email_header") {
    return (
      <div
        onClick={onClick}
        className={`overflow-hidden rounded-xl border border-[#E4E4E0] bg-white ${clickableClass}`}
      >
        <div className="border-b border-[#EFEFEB] bg-[#FAF9F6] px-4 py-2.5">
          <div className="truncate text-[10px] text-[#5C5C57]">
            From: {brand.name} &middot; Subject:
          </div>
          <div className="truncate text-xs font-semibold text-[#141413]">
            {shot.headline || brand.tagline}
          </div>
        </div>
        <div className="p-3.5">
          <ArtworkSurface
            shot={shot}
            medium={medium}
            brand={brand}
            showOverlay={false}
            compact={compact}
            roundedClass="rounded-md"
          />
          <div className="mt-3 text-center">
            <h4 className="font-serif text-base font-semibold text-[#141413]">{shot.headline}</h4>
            <p className="mt-1 text-xs text-[#5C5C57]">{shot.subcopy}</p>
            {shot.ctaText && (
              <span
                className="mt-2.5 inline-flex rounded-md px-3.5 py-1.5 text-[11px] font-semibold text-white"
                style={{ backgroundColor: brand.accentColor || "#1F4BFF" }}
              >
                {shot.ctaText}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (medium.id === "linkedin_ad") {
    return (
      <div
        onClick={onClick}
        className={`overflow-hidden rounded-xl border border-[#E4E4E0] bg-white ${clickableClass}`}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2.5">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-[11px] font-bold text-white"
            style={{ backgroundColor: brand.primaryColor || "#141413" }}
          >
            {(brand.name || "B").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[#141413]">{brand.name}</div>
            <div className="truncate text-[10px] text-[#5C5C57]">Promoted</div>
          </div>
        </div>
        <p className="line-clamp-2 px-3.5 pb-2.5 text-xs text-[#141413]">
          {shot.caption || shot.subcopy}
        </p>
        <ArtworkSurface
          shot={shot}
          medium={medium}
          brand={brand}
          showOverlay={false}
          compact={compact}
          roundedClass="rounded-none"
        />
        <div className="flex items-center justify-between gap-2 border-t border-[#EFEFEB] bg-[#F7F7F5] px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[#141413]">{shot.headline}</div>
            <div className="truncate text-[10px] text-[#5C5C57]">{brand.tagline}</div>
          </div>
          <span
            className="shrink-0 rounded-md border px-2.5 py-1 text-[10px] font-semibold"
            style={{
              borderColor: brand.accentColor || "#1F4BFF",
              color: brand.accentColor || "#1F4BFF",
            }}
          >
            {shot.ctaText || "Learn more"}
          </span>
        </div>
        <div className="flex items-center gap-5 px-3.5 py-2 text-[10px] text-[#5C5C57]">
          <span className="inline-flex items-center gap-1">
            <ThumbsUp className="h-3 w-3" /> Like
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle className="h-3 w-3" /> Comment
          </span>
          <span className="inline-flex items-center gap-1">
            <Share2 className="h-3 w-3" /> Share
          </span>
        </div>
      </div>
    );
  }

  // Storefront poster / default
  return (
    <div
      onClick={onClick}
      className={`overflow-hidden rounded-xl border border-[#E4E4E0] bg-[#FAF9F6] p-3 ${clickableClass}`}
    >
      <div className="overflow-hidden border border-[#DCDCD5] bg-white p-2 shadow-sm">
        <ArtworkSurface
          shot={shot}
          medium={medium}
          brand={brand}
          showOverlay={true}
          compact={compact}
          roundedClass="rounded-none"
        />
      </div>
    </div>
  );
};
