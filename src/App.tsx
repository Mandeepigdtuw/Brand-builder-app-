import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import type {
  AppView,
  BrandProfile,
  Campaign,
  CampaignShot,
  ImageResolution,
  NanoBananaModel,
} from "./types/brand";
import {
  DEFAULT_BRAND_PROFILE,
  MEDIUM_PRESETS,
  SAMPLE_CAMPAIGN,
  getMediumById,
} from "./data/mediums";
import {
  loadSavedBrandProfile,
  loadSavedCampaigns,
  saveBrandProfile,
  saveCampaigns,
} from "./lib/storage";
import {
  copyToClipboard,
  downloadReadyToUsePng,
  fileToDataUrl,
  urlToBase64Asset,
  type Base64Asset,
} from "./lib/mediaUtils";
import { MediumMockup } from "./components/MediumMockup";
import { BrandKitView } from "./components/BrandKitView";
import { CampaignBoardView } from "./components/CampaignBoardView";
import { GalleryView } from "./components/GalleryView";
import { ShotInspectorModal } from "./components/ShotInspectorModal";

interface BriefShot {
  mediumId: string;
  headline: string;
  subcopy: string;
  ctaText: string;
  caption: string;
  shotPrompt: string;
}

interface BriefResponse {
  visualStyleLock: string;
  artDirectionSummary: string;
  shots: BriefShot[];
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [view, setView] = useState<AppView>("studio");
  const [brand, setBrand] = useState<BrandProfile>(DEFAULT_BRAND_PROFILE);
  const [campaigns, setCampaigns] = useState<Campaign[]>([SAMPLE_CAMPAIGN]);
  const [activeCampaignId, setActiveCampaignId] = useState<string>(SAMPLE_CAMPAIGN.id);
  const [selectedShotId, setSelectedShotId] = useState<string>(SAMPLE_CAMPAIGN.shots[0].id);
  const [previewMode, setPreviewMode] = useState<"mockup" | "ready" | "artwork">("mockup");
  const [inspectorShotId, setInspectorShotId] = useState<string | null>(null);

  const [isGeneratingPack, setIsGeneratingPack] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [exportingActive, setExportingActive] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const quickAnchorInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef(false);

  // Hydrate persisted brand profile & campaigns from IndexedDB
  useEffect(() => {
    let active = true;
    (async () => {
      const [savedBrand, savedCampaigns] = await Promise.all([
        loadSavedBrandProfile(),
        loadSavedCampaigns(),
      ]);
      if (!active) return;
      if (savedBrand) setBrand(savedBrand);
      if (savedCampaigns && savedCampaigns.length > 0) {
        setCampaigns(savedCampaigns);
        setActiveCampaignId(savedCampaigns[0].id);
        setSelectedShotId(savedCampaigns[0].shots[0]?.id ?? "");
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist changes back to IndexedDB
  useEffect(() => {
    if (!hydrated) return;
    saveBrandProfile(brand);
  }, [brand, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveCampaigns(campaigns);
  }, [campaigns, hydrated]);

  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.id === activeCampaignId) ?? campaigns[0],
    [campaigns, activeCampaignId]
  );

  const selectedShot = useMemo(() => {
    if (!activeCampaign) return null;
    return (
      activeCampaign.shots.find((s) => s.id === selectedShotId) ??
      activeCampaign.shots[0] ??
      null
    );
  }, [activeCampaign, selectedShotId]);

  const inspectorShot = useMemo(() => {
    if (!activeCampaign || !inspectorShotId) return null;
    return activeCampaign.shots.find((s) => s.id === inspectorShotId) ?? null;
  }, [activeCampaign, inspectorShotId]);

  const updateActiveCampaign = (updater: (camp: Campaign) => Campaign) => {
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === activeCampaign.id
          ? { ...updater(c), updatedAt: new Date().toISOString() }
          : c
      )
    );
  };

  const updateShotInActive = (shotId: string, updater: (shot: CampaignShot) => CampaignShot) => {
    updateActiveCampaign((camp) => ({
      ...camp,
      shots: camp.shots.map((s) => (s.id === shotId ? updater(s) : s)),
    }));
  };

  const handleToggleMedium = (mediumId: string) => {
    updateActiveCampaign((camp) => {
      const exists = camp.selectedMediumIds.includes(mediumId);
      if (exists && camp.selectedMediumIds.length <= 1) return camp;
      const nextIds = exists
        ? camp.selectedMediumIds.filter((id) => id !== mediumId)
        : [...camp.selectedMediumIds, mediumId];
      return { ...camp, selectedMediumIds: nextIds };
    });
  };

  const buildReferenceImages = async (
    consistencyLock: boolean,
    heroShotUrl?: string,
    heroShotMime?: string
  ): Promise<Array<{ data: string; mimeType: string; role: "anchor" | "logo" | "previous_shot" }>> => {
    const refs: Array<{ data: string; mimeType: string; role: "anchor" | "logo" | "previous_shot" }> = [];
    if (!consistencyLock) return refs;

    if (brand.anchorImageUrl) {
      try {
        const asset: Base64Asset = await urlToBase64Asset(
          brand.anchorImageUrl,
          brand.anchorImageMime || "image/jpeg"
        );
        if (asset.data) {
          refs.push({ data: asset.data, mimeType: asset.mimeType, role: "anchor" });
        }
      } catch {
        // Skip unreachable reference cleanly
      }
    }

    if (brand.logoImageUrl) {
      try {
        const asset: Base64Asset = await urlToBase64Asset(
          brand.logoImageUrl,
          brand.logoImageMime || "image/png"
        );
        if (asset.data) {
          refs.push({ data: asset.data, mimeType: asset.mimeType, role: "logo" });
        }
      } catch {
        // Skip unreachable logo cleanly
      }
    }

    if (heroShotUrl && heroShotUrl !== brand.anchorImageUrl) {
      try {
        const asset: Base64Asset = await urlToBase64Asset(
          heroShotUrl,
          heroShotMime || "image/png"
        );
        if (asset.data) {
          refs.push({ data: asset.data, mimeType: asset.mimeType, role: "previous_shot" });
        }
      } catch {
        // Skip unreachable hero shot cleanly
      }
    }

    return refs;
  };

  const callGenerateShotApi = async (params: {
    model: NanoBananaModel;
    resolution: ImageResolution;
    mediumId: string;
    visualStyleLock: string;
    shotPrompt: string;
    editInstruction?: string;
    referenceImages: Array<{ data: string; mimeType: string; role: "anchor" | "logo" | "previous_shot" }>;
    includeCleanTextSpace: boolean;
  }): Promise<{ imageDataUrl: string; mimeType: string; modelUsed: string }> => {
    const medium = getMediumById(params.mediumId);
    const res = await fetch("/api/gemini/generate-shot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: params.model,
        aspectRatio: medium.aspectRatio,
        imageSize: params.resolution,
        brandName: brand.name,
        brandColors: {
          primary: brand.primaryColor,
          secondary: brand.secondaryColor,
          accent: brand.accentColor,
        },
        visualStyleLock: params.visualStyleLock,
        mediumLabel: medium.label,
        shotPrompt: params.shotPrompt,
        editInstruction: params.editInstruction,
        referenceImages: params.referenceImages,
        includeCleanTextSpace: params.includeCleanTextSpace,
      }),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      imageDataUrl?: string;
      mimeType?: string;
      modelUsed?: string;
      error?: string;
    };

    if (!res.ok || !payload.imageDataUrl) {
      throw new Error(payload.error || `Image generation failed (HTTP ${res.status}).`);
    }

    return {
      imageDataUrl: payload.imageDataUrl,
      mimeType: payload.mimeType || "image/png",
      modelUsed: payload.modelUsed || params.model,
    };
  };

  /**
   * Generate an entire cohesive multi-medium pack:
   * 1. Build a locked visual bible + tailored per-medium copy via gemini-helium.
   * 2. Generate shot #1 first using brand anchor/logo references.
   * 3. Chain shot #1 as an additional visual reference into shots #2..N so lighting,
   *    materials, palette, and product silhouette stay tightly consistent across mediums.
   */
  const handleGeneratePack = async () => {
    if (isGeneratingPack) {
      abortRef.current = true;
      return;
    }

    setGlobalError(null);
    abortRef.current = false;
    setIsGeneratingPack(true);
    setView("studio");

    const targetMediums = activeCampaign.selectedMediumIds.map((id) => getMediumById(id));
    if (targetMediums.length === 0) {
      setGlobalError("Select at least one marketing medium to generate.");
      setIsGeneratingPack(false);
      return;
    }

    try {
      setProgressText("Writing locked visual brief & medium copy...");

      const briefRes = await fetch("/api/gemini/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand,
          campaignTitle: activeCampaign.title,
          campaignGoal: activeCampaign.goal,
          productDescription: activeCampaign.productDescription,
          selectedMediums: targetMediums.map((m) => ({
            id: m.id,
            label: m.label,
            aspectRatio: m.aspectRatio,
            description: m.description,
          })),
        }),
      });

      const briefData = (await briefRes.json().catch(() => ({}))) as Partial<BriefResponse> & {
        error?: string;
      };

      if (!briefRes.ok || !briefData.shots || !briefData.visualStyleLock) {
        throw new Error(
          briefData.error || `Could not create campaign brief (HTTP ${briefRes.status}).`
        );
      }

      if (abortRef.current) return;

      const placeholderShots: CampaignShot[] = targetMediums.map((medium) => {
        const entry = briefData.shots!.find((s) => s.mediumId === medium.id);
        return {
          id: createId("shot"),
          mediumId: medium.id,
          headline: entry?.headline || activeCampaign.title,
          subcopy: entry?.subcopy || brand.tagline,
          ctaText: entry?.ctaText || "Learn more",
          caption: entry?.caption || "",
          shotPrompt: entry?.shotPrompt || `${medium.label} shot for ${brand.name}`,
          imageUrl: "",
          mimeType: "image/png",
          overlayPlacement: medium.defaultOverlay,
          modelUsed: activeCampaign.model,
          generatedAt: new Date().toISOString(),
          status: "generating",
          isSample: false,
        };
      });

      updateActiveCampaign((camp) => ({
        ...camp,
        visualStyleLock: briefData.visualStyleLock || camp.visualStyleLock,
        artDirectionSummary: briefData.artDirectionSummary || camp.artDirectionSummary,
        shots: placeholderShots,
        isSample: false,
      }));
      setSelectedShotId(placeholderShots[0].id);

      let firstHeroUrl = "";
      let firstHeroMime = "";

      for (let i = 0; i < placeholderShots.length; i++) {
        if (abortRef.current) break;
        const shot = placeholderShots[i];
        const medium = getMediumById(shot.mediumId);
        setProgressText(
          `Generating ${i + 1} of ${placeholderShots.length} · ${medium.label}...`
        );

        try {
          const refs = await buildReferenceImages(
            activeCampaign.consistencyLock,
            firstHeroUrl,
            firstHeroMime
          );

          const generated = await callGenerateShotApi({
            model: activeCampaign.model,
            resolution: activeCampaign.resolution,
            mediumId: shot.mediumId,
            visualStyleLock: briefData.visualStyleLock,
            shotPrompt: shot.shotPrompt,
            referenceImages: refs,
            includeCleanTextSpace: medium.defaultOverlay !== "none",
          });

          if (!firstHeroUrl) {
            firstHeroUrl = generated.imageDataUrl;
            firstHeroMime = generated.mimeType;
          }

          updateShotInActive(shot.id, (prev) => ({
            ...prev,
            imageUrl: generated.imageDataUrl,
            mimeType: generated.mimeType,
            modelUsed: generated.modelUsed,
            generatedAt: new Date().toISOString(),
            status: "ready",
            errorMessage: undefined,
            isSample: false,
          }));
        } catch (shotErr) {
          const message =
            shotErr instanceof Error ? shotErr.message : "Failed to generate this shot.";
          updateShotInActive(shot.id, (prev) => ({
            ...prev,
            status: "error",
            errorMessage: message,
          }));
          setGlobalError(message);

          // Stop chaining immediately on quota/key errors so user isn't hit with repeated errors
          if (message.includes("Quota") || message.includes("API key")) {
            for (let k = i + 1; k < placeholderShots.length; k++) {
              updateShotInActive(placeholderShots[k].id, (prev) => ({
                ...prev,
                status: "error",
                errorMessage: "Skipped due to API quota or key error.",
              }));
            }
            break;
          }
        }
      }
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Unexpected error generating campaign pack."
      );
    } finally {
      setIsGeneratingPack(false);
      setProgressText("");
      abortRef.current = false;
    }
  };

  const handleRegenerateShot = async (shot: CampaignShot) => {
    setGlobalError(null);
    updateShotInActive(shot.id, (prev) => ({
      ...prev,
      status: "generating",
      errorMessage: undefined,
    }));

    try {
      const siblingHero = activeCampaign.shots.find(
        (s) => s.id !== shot.id && s.status === "ready" && Boolean(s.imageUrl)
      );
      const refs = await buildReferenceImages(
        activeCampaign.consistencyLock,
        siblingHero?.imageUrl,
        siblingHero?.mimeType
      );
      const medium = getMediumById(shot.mediumId);
      const generated = await callGenerateShotApi({
        model: activeCampaign.model,
        resolution: activeCampaign.resolution,
        mediumId: shot.mediumId,
        visualStyleLock: activeCampaign.visualStyleLock || brand.visualStyle,
        shotPrompt: shot.shotPrompt,
        referenceImages: refs,
        includeCleanTextSpace: shot.overlayPlacement !== "none",
      });

      updateShotInActive(shot.id, (prev) => ({
        ...prev,
        imageUrl: generated.imageDataUrl,
        mimeType: generated.mimeType,
        modelUsed: generated.modelUsed,
        generatedAt: new Date().toISOString(),
        status: "ready",
        errorMessage: undefined,
        isSample: false,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Regeneration failed.";
      updateShotInActive(shot.id, (prev) => ({
        ...prev,
        status: "error",
        errorMessage: msg,
      }));
      setGlobalError(msg);
    }
  };

  const handleRefineShot = async (shot: CampaignShot, editInstruction: string) => {
    setGlobalError(null);
    updateShotInActive(shot.id, (prev) => ({
      ...prev,
      status: "generating",
      errorMessage: undefined,
    }));

    try {
      const refs: Array<{ data: string; mimeType: string; role: "anchor" | "logo" | "previous_shot" }> = [];
      if (shot.imageUrl) {
        const currentAsset = await urlToBase64Asset(shot.imageUrl, shot.mimeType || "image/jpeg");
        refs.push({
          data: currentAsset.data,
          mimeType: currentAsset.mimeType,
          role: "previous_shot",
        });
      }
      if (brand.anchorImageUrl && activeCampaign.consistencyLock) {
        const anchorAsset = await urlToBase64Asset(
          brand.anchorImageUrl,
          brand.anchorImageMime || "image/jpeg"
        );
        refs.push({
          data: anchorAsset.data,
          mimeType: anchorAsset.mimeType,
          role: "anchor",
        });
      }

      const generated = await callGenerateShotApi({
        model: activeCampaign.model,
        resolution: activeCampaign.resolution,
        mediumId: shot.mediumId,
        visualStyleLock: activeCampaign.visualStyleLock || brand.visualStyle,
        shotPrompt: shot.shotPrompt,
        editInstruction,
        referenceImages: refs,
        includeCleanTextSpace: shot.overlayPlacement !== "none",
      });

      updateShotInActive(shot.id, (prev) => ({
        ...prev,
        imageUrl: generated.imageDataUrl,
        mimeType: generated.mimeType,
        modelUsed: generated.modelUsed,
        generatedAt: new Date().toISOString(),
        status: "ready",
        errorMessage: undefined,
        isSample: false,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Refinement failed.";
      updateShotInActive(shot.id, (prev) => ({
        ...prev,
        status: "error",
        errorMessage: msg,
      }));
      setGlobalError(msg);
    }
  };

  const handleQuickAnchorUpload = async (file: File | undefined) => {
    if (!file) return;
    const { dataUrl, mimeType } = await fileToDataUrl(file);
    setBrand((prev) => ({
      ...prev,
      anchorImageUrl: dataUrl,
      anchorImageMime: mimeType,
    }));
  };

  const handleCreateNewCampaign = () => {
    const newCamp: Campaign = {
      id: createId("campaign"),
      title: "New Campaign Launch",
      goal: "Introduce our latest release with a bold launch offer across social and WhatsApp.",
      productDescription: brand.visualStyle,
      visualStyleLock: brand.visualStyle,
      artDirectionSummary: "Fresh multi-medium campaign inheriting your active Brand Kit.",
      selectedMediumIds: ["instagram_post", "whatsapp_broadcast", "whatsapp_status", "outdoor_billboard"],
      shots: [],
      model: activeCampaign?.model || "gemini-3.1-flash-lite-image",
      resolution: activeCampaign?.resolution || "1K",
      consistencyLock: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isSample: false,
    };
    setCampaigns((prev) => [newCamp, ...prev]);
    setActiveCampaignId(newCamp.id);
    setSelectedShotId("");
    setView("studio");
  };

  const handleDuplicateCampaign = (camp: Campaign) => {
    const copy: Campaign = {
      ...camp,
      id: createId("campaign"),
      title: `${camp.title} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isSample: false,
      shots: camp.shots.map((s) => ({ ...s, id: createId("shot") })),
    };
    setCampaigns((prev) => [copy, ...prev]);
    setActiveCampaignId(copy.id);
    setSelectedShotId(copy.shots[0]?.id ?? "");
    setView("studio");
  };

  const handleDeleteCampaign = (id: string) => {
    setCampaigns((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) return [SAMPLE_CAMPAIGN];
      if (activeCampaignId === id) {
        setActiveCampaignId(remaining[0].id);
        setSelectedShotId(remaining[0].shots[0]?.id ?? "");
      }
      return remaining;
    });
  };

  const handleCopyActiveCaption = async () => {
    if (!selectedShot) return;
    await copyToClipboard(selectedShot.caption || `${selectedShot.headline}\n${selectedShot.subcopy}`);
    setCopiedCaption(true);
    window.setTimeout(() => setCopiedCaption(false), 1600);
  };

  const handleDownloadActive = async () => {
    if (!selectedShot?.imageUrl) return;
    setExportingActive(true);
    try {
      await downloadReadyToUsePng(selectedShot, getMediumById(selectedShot.mediumId), brand);
    } finally {
      setExportingActive(false);
    }
  };

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: "studio", label: "Studio" },
    { id: "board", label: "Board" },
    { id: "brand-kit", label: "Brand Kit" },
    { id: "campaigns", label: "Campaigns" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F7F5] text-[#141413]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 border-b border-[#E4E4E0] bg-white/95 px-6 py-3.5 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setView("studio")}
          className="font-sans text-lg font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0"
        >
          Brand Builder
        </button>

        <nav className="hidden items-center gap-7 md:flex">
          {navItems.map((item) => {
            const isActive = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 studio-transition ${
                  isActive ? "text-[#141413]" : "text-[#5C5C57] hover:text-[#141413]"
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#1F4BFF]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleGeneratePack}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1F4BFF] px-4 py-2 text-xs font-semibold text-white studio-transition hover:bg-[#153AD6] whitespace-nowrap shrink-0"
          >
            {isGeneratingPack ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Stop Pack
              </>
            ) : (
              "Generate Pack"
            )}
          </button>
        </div>
      </header>

      {/* Mobile navigation strip */}
      <nav className="flex items-center gap-1 overflow-x-auto border-b border-[#E4E4E0] bg-white px-4 py-2 md:hidden">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 studio-transition ${
              view === item.id
                ? "bg-[#141413] text-white"
                : "text-[#5C5C57] hover:bg-[#EFEFEB]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1">
        {view === "brand-kit" && (
          <BrandKitView
            brand={brand}
            onChange={setBrand}
            onResetSample={() => setBrand(DEFAULT_BRAND_PROFILE)}
          />
        )}

        {view === "board" && activeCampaign && (
          <CampaignBoardView
            campaign={activeCampaign}
            brand={brand}
            onInspectShot={(shot) => setInspectorShotId(shot.id)}
            onRegenerateShot={handleRegenerateShot}
            onGoToStudio={() => setView("studio")}
          />
        )}

        {view === "campaigns" && (
          <GalleryView
            campaigns={campaigns}
            activeCampaignId={activeCampaign.id}
            onSelectCampaign={(id) => {
              const target = campaigns.find((c) => c.id === id);
              setActiveCampaignId(id);
              setSelectedShotId(target?.shots[0]?.id ?? "");
              setView("studio");
            }}
            onCreateNew={handleCreateNewCampaign}
            onDuplicate={handleDuplicateCampaign}
            onDelete={handleDeleteCampaign}
          />
        )}

        {view === "studio" && activeCampaign && (
          <div className="mx-auto flex w-full max-w-[1440px] flex-col lg:min-h-[calc(100vh-61px)] lg:flex-row">
            {/* Left Composer Sidebar */}
            <aside className="w-full border-b border-[#E4E4E0] bg-white lg:w-[390px] lg:shrink-0 lg:border-b-0 lg:border-r">
              <div className="space-y-6 p-6">
                {/* Brand Anchor Summary */}
                <div className="flex items-center justify-between gap-3 border-b border-[#EFEFEB] pb-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => quickAnchorInputRef.current?.click()}
                      className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E0] bg-[#EFEFEB]"
                      title="Click to replace anchor product photo"
                    >
                      {brand.anchorImageUrl ? (
                        <img
                          src={brand.anchorImageUrl}
                          alt={brand.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Upload className="mx-auto h-4 w-4 text-[#5C5C57]" />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-[#141413]/50 text-white opacity-0 studio-transition group-hover:opacity-100">
                        <Upload className="h-3.5 w-3.5" />
                      </span>
                    </button>
                    <input
                      ref={quickAnchorInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleQuickAnchorUpload(e.target.files?.[0])}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#141413]">
                        {brand.name || "Untitled Brand"}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#5C5C57]">
                        <span className="truncate">{brand.industry || "Brand Kit"}</span>
                        <span aria-hidden="true">&middot;</span>
                        <span className="inline-flex items-center gap-1">
                          {[brand.primaryColor, brand.secondaryColor, brand.accentColor].map(
                            (hex, idx) => (
                              <span
                                key={idx}
                                className="inline-block h-2.5 w-2.5 rounded-[2px] border border-[#D4D4CE]"
                                style={{ backgroundColor: hex }}
                              />
                            )
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView("brand-kit")}
                    className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#1F4BFF] studio-transition hover:bg-[#1F4BFF]/[0.06] whitespace-nowrap shrink-0"
                  >
                    Edit Kit
                  </button>
                </div>

                {/* Campaign Brief */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold text-[#141413]">Campaign Brief</h2>
                    <button
                      type="button"
                      onClick={handleCreateNewCampaign}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C5C57] hover:text-[#141413]"
                    >
                      <Plus className="h-3 w-3" />
                      New
                    </button>
                  </div>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-[#5C5C57]">
                      Campaign Title
                    </span>
                    <input
                      type="text"
                      value={activeCampaign.title}
                      onChange={(e) =>
                        updateActiveCampaign((c) => ({ ...c, title: e.target.value }))
                      }
                      placeholder="e.g. Summer Launch Week"
                      className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-2 text-sm text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-[#5C5C57]">
                      Goal & Offer
                    </span>
                    <textarea
                      rows={3}
                      value={activeCampaign.goal}
                      onChange={(e) =>
                        updateActiveCampaign((c) => ({ ...c, goal: e.target.value }))
                      }
                      placeholder="What are you announcing, promoting, or asking customers to do?"
                      className="w-full resize-none rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] p-3 text-xs leading-relaxed text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-[#5C5C57]">
                      Product / Subject Details
                    </span>
                    <textarea
                      rows={2}
                      value={activeCampaign.productDescription}
                      onChange={(e) =>
                        updateActiveCampaign((c) => ({
                          ...c,
                          productDescription: e.target.value,
                        }))
                      }
                      placeholder="Describe exact packaging, materials, colors, or key prop."
                      className="w-full resize-none rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] p-3 text-xs leading-relaxed text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>

                {/* Mediums Grid */}
                <div className="space-y-2.5 border-t border-[#EFEFEB] pt-5">
                  <div className="flex items-baseline justify-between">
                    <h2 className="text-xs font-semibold text-[#141413]">Target Mediums</h2>
                    <span className="font-mono text-[11px] text-[#5C5C57] tabular-nums">
                      {activeCampaign.selectedMediumIds.length} selected
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {MEDIUM_PRESETS.map((medium) => {
                      const active = activeCampaign.selectedMediumIds.includes(medium.id);
                      return (
                        <button
                          key={medium.id}
                          type="button"
                          onClick={() => handleToggleMedium(medium.id)}
                          className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left studio-transition ${
                            active
                              ? "border-[#1F4BFF] bg-[#1F4BFF]/[0.06] text-[#141413]"
                              : "border-[#E4E4E0] bg-[#FAF9F7] text-[#5C5C57] hover:border-[#C9C9C2] hover:text-[#141413]"
                          }`}
                        >
                          <span className="w-full truncate text-xs font-semibold">
                            {medium.shortLabel}
                          </span>
                          <span className="font-mono text-[10px] opacity-80 tabular-nums">
                            {medium.aspectRatio}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Nano-Banana Model & Consistency Lock */}
                <div className="space-y-3 border-t border-[#EFEFEB] pt-5">
                  <h2 className="text-xs font-semibold text-[#141413]">Nano-Banana Engine</h2>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#EFEFEB] p-1">
                    {(
                      [
                        { id: "gemini-3.1-flash-lite-image", label: "Nano Banana Lite" },
                        { id: "gemini-nano-banana-3", label: "Nano Banana 3" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          updateActiveCampaign((c) => ({ ...c, model: m.id }))
                        }
                        className={`rounded-md px-2 py-1.5 text-[11px] font-medium whitespace-nowrap studio-transition ${
                          activeCampaign.model === m.id
                            ? "bg-white text-[#141413] shadow-sm"
                            : "text-[#5C5C57] hover:text-[#141413]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {activeCampaign.model === "gemini-nano-banana-3" && (
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[#5C5C57]">Resolution</span>
                      <div className="flex gap-1 rounded-md bg-[#EFEFEB] p-0.5">
                        {(["1K", "2K", "4K"] as ImageResolution[]).map((res) => (
                          <button
                            key={res}
                            type="button"
                            onClick={() =>
                              updateActiveCampaign((c) => ({ ...c, resolution: res }))
                            }
                            className={`rounded px-2.5 py-1 font-mono text-[10px] font-medium studio-transition ${
                              activeCampaign.resolution === res
                                ? "bg-white text-[#141413] shadow-sm"
                                : "text-[#5C5C57] hover:text-[#141413]"
                            }`}
                          >
                            {res}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] p-3">
                    <input
                      type="checkbox"
                      checked={activeCampaign.consistencyLock}
                      onChange={(e) =>
                        updateActiveCampaign((c) => ({
                          ...c,
                          consistencyLock: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-3.5 w-3.5 accent-[#1F4BFF]"
                    />
                    <div className="min-w-0">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                        <Lock className="h-3 w-3 text-[#1F4BFF]" />
                        Consistency Lock
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[#5C5C57]">
                        Chains your anchor photo and first shot as references for every medium.
                      </span>
                    </div>
                  </label>
                </div>

                {/* Primary CTA */}
                <button
                  type="button"
                  onClick={handleGeneratePack}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1F4BFF] px-4 py-3 text-sm font-semibold text-white studio-transition hover:bg-[#153AD6]"
                >
                  {isGeneratingPack ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cancel Generation
                    </>
                  ) : (
                    `Generate ${activeCampaign.selectedMediumIds.length} Consistent Shots`
                  )}
                </button>

                {progressText && (
                  <p className="text-center text-xs font-medium text-[#1F4BFF]">
                    {progressText}
                  </p>
                )}
              </div>
            </aside>

            {/* Right Interactive Stage */}
            <section className="flex min-w-0 flex-1 flex-col p-6 lg:p-8">
              {globalError && (
                <div className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p className="leading-relaxed">{globalError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGlobalError(null)}
                    className="rounded p-1 text-[#991B1B] hover:bg-[#FEE2E2]"
                    aria-label="Dismiss error"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Stage Header */}
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E0] pb-5">
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5C57]">
                    <span>{brand.name}</span>
                    <span aria-hidden="true">&middot;</span>
                    <span className="tabular-nums">{activeCampaign.shots.length} shots</span>
                    <span aria-hidden="true">&middot;</span>
                    <span>
                      {activeCampaign.model === "gemini-nano-banana-3"
                        ? "Nano Banana 3"
                        : "Nano Banana Lite"}
                    </span>
                    {activeCampaign.isSample && (
                      <>
                        <span aria-hidden="true">&middot;</span>
                        <span>Sample showcase</span>
                      </>
                    )}
                  </div>
                  <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#141413] sm:text-3xl">
                    {activeCampaign.title}
                  </h1>
                  <p className="mt-1 text-sm text-[#5C5C57]">
                    {activeCampaign.artDirectionSummary}
                  </p>
                </div>

                <div className="flex items-center gap-1 rounded-lg bg-[#EFEFEB] p-1">
                  {(
                    [
                      { id: "mockup", label: "Mockup" },
                      { id: "ready", label: "Ready PNG" },
                      { id: "artwork", label: "Raw Shot" },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPreviewMode(mode.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 studio-transition ${
                        previewMode === mode.id
                          ? "bg-white text-[#141413] shadow-sm"
                          : "text-[#5C5C57] hover:text-[#141413]"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Shot Preview Canvas */}
              {selectedShot ? (
                <div className="flex flex-1 flex-col gap-8">
                  <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-12">
                    {/* Focal Preview */}
                    <div className="xl:col-span-7">
                      <div className="mx-auto w-full max-w-[560px]">
                        <MediumMockup
                          shot={selectedShot}
                          medium={getMediumById(selectedShot.mediumId)}
                          brand={brand}
                          mode={previewMode}
                          onClick={() => setInspectorShotId(selectedShot.id)}
                        />
                      </div>
                    </div>

                    {/* Right Contextual Copy & Quick Export Panel */}
                    <div className="space-y-5 xl:col-span-5">
                      <div>
                        <p className="text-xs font-medium text-[#5C5C57]">
                          {getMediumById(selectedShot.mediumId).label}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#5C5C57] tabular-nums">
                          {getMediumById(selectedShot.mediumId).dimensionsLabel} &middot;{" "}
                          {getMediumById(selectedShot.mediumId).aspectRatio}
                        </p>
                        <h3 className="mt-3 font-serif text-xl font-semibold text-[#141413]">
                          {selectedShot.headline}
                        </h3>
                        <p className="mt-1 text-sm text-[#5C5C57]">{selectedShot.subcopy}</p>
                      </div>

                      <div className="rounded-xl border border-[#E4E4E0] bg-white p-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#141413]">
                            {getMediumById(selectedShot.mediumId).category === "whatsapp"
                              ? "Ready WhatsApp Message"
                              : "Ready Post Caption"}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyActiveCaption}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#1F4BFF] hover:underline"
                          >
                            {copiedCaption ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedCaption ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <p className="whitespace-pre-line text-xs leading-relaxed text-[#3A3A36]">
                          {selectedShot.caption || selectedShot.subcopy}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={handleDownloadActive}
                          disabled={!selectedShot.imageUrl || exportingActive}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#141413] px-4 py-2.5 text-xs font-semibold text-white studio-transition hover:bg-[#2C2C2A] disabled:opacity-45 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {exportingActive ? "Exporting..." : "Download Ready PNG"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectorShotId(selectedShot.id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E4E0] bg-white px-3.5 py-2.5 text-xs font-medium text-[#141413] studio-transition hover:bg-[#EFEFEB] whitespace-nowrap"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          Edit & Refine
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRegenerateShot(selectedShot)}
                          disabled={selectedShot.status === "generating"}
                          className="inline-flex items-center justify-center rounded-lg border border-[#E4E4E0] bg-white px-3 py-2.5 text-[#141413] studio-transition hover:bg-[#EFEFEB] disabled:opacity-45"
                          title="Regenerate this shot"
                          aria-label="Regenerate shot"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              selectedShot.status === "generating" ? "animate-spin" : ""
                            }`}
                          />
                        </button>
                      </div>

                      {/* Locked visual bible summary */}
                      {activeCampaign.visualStyleLock && (
                        <div className="border-t border-[#E4E4E0] pt-4">
                          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#141413]">
                            <Lock className="h-3 w-3 text-[#5C5C57]" />
                            Visual Style Lock
                          </div>
                          <p className="text-[11px] leading-relaxed text-[#5C5C57]">
                            {activeCampaign.visualStyleLock}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Consistency Strip: Click between every medium shot */}
                  <div className="border-t border-[#E4E4E0] pt-6">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-xs font-semibold text-[#141413]">
                        Campaign Shots ({activeCampaign.shots.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => setView("board")}
                        className="text-xs font-medium text-[#1F4BFF] hover:underline"
                      >
                        Compare All on Board
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                      {activeCampaign.shots.map((shot) => {
                        const medium = getMediumById(shot.mediumId);
                        const isSelected = shot.id === selectedShot.id;
                        return (
                          <button
                            key={shot.id}
                            type="button"
                            onClick={() => setSelectedShotId(shot.id)}
                            className={`group overflow-hidden rounded-xl border bg-white text-left studio-transition ${
                              isSelected
                                ? "border-[#1F4BFF] ring-1 ring-[#1F4BFF]"
                                : "border-[#E4E4E0] hover:border-[#B8B8B0]"
                            }`}
                          >
                            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFEFEB]">
                              {shot.imageUrl ? (
                                <img
                                  src={shot.imageUrl}
                                  alt={medium.label}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover studio-transition group-hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[11px] text-[#5C5C57]">
                                  {shot.status === "generating" ? (
                                    <Loader2 className="h-4 w-4 animate-spin text-[#1F4BFF]" />
                                  ) : (
                                    "Pending"
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="px-3 py-2">
                              <div className="truncate text-xs font-semibold text-[#141413]">
                                {medium.shortLabel}
                              </div>
                              <div className="font-mono text-[10px] text-[#5C5C57] tabular-nums">
                                {medium.aspectRatio}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4D4CE] bg-white px-6 py-20 text-center">
                  <h2 className="font-serif text-2xl font-semibold text-[#141413]">
                    Ready to build your campaign
                  </h2>
                  <p className="mt-2 max-w-md text-sm text-[#5C5C57]">
                    Review your campaign brief, pick the mediums you want—from Instagram posts to
                    WhatsApp messages and billboards—and generate a cohesive set of shots with
                    Nano-Banana.
                  </p>
                  <button
                    type="button"
                    onClick={handleGeneratePack}
                    className="mt-6 rounded-lg bg-[#1F4BFF] px-5 py-2.5 text-sm font-semibold text-white studio-transition hover:bg-[#153AD6]"
                  >
                    Generate {activeCampaign.selectedMediumIds.length} Consistent Shots
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Lightbox Inspector & Refinement Modal */}
      <ShotInspectorModal
        shot={inspectorShot}
        brand={brand}
        onClose={() => setInspectorShotId(null)}
        onUpdateShot={(updated) => updateShotInActive(updated.id, () => updated)}
        onRefineShot={handleRefineShot}
        onRegenerateShot={handleRegenerateShot}
      />
    </div>
  );
}
