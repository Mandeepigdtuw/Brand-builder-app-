export type NanoBananaModel = "gemini-3.1-flash-lite-image" | "gemini-nano-banana-3";
export type ImageResolution = "1K" | "2K" | "4K";

export type MediumCategory = "social" | "whatsapp" | "ooh" | "email";

export type OverlayPlacement = "bottom" | "top" | "none";

export interface MediumPreset {
  id: string;
  label: string;
  shortLabel: string;
  category: MediumCategory;
  aspectRatio: "1:1" | "3:4" | "4:5" | "4:3" | "9:16" | "16:9" | "3:2";
  width: number;
  height: number;
  dimensionsLabel: string;
  description: string;
  defaultOverlay: OverlayPlacement;
}

export interface BrandProfile {
  name: string;
  handle: string;
  industry: string;
  tagline: string;
  voice: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  visualStyle: string;
  anchorImageUrl: string;
  anchorImageMime: string;
  logoImageUrl: string;
  logoImageMime: string;
}

export interface CampaignShot {
  id: string;
  mediumId: string;
  headline: string;
  subcopy: string;
  ctaText: string;
  caption: string;
  shotPrompt: string;
  imageUrl: string;
  mimeType: string;
  overlayPlacement: OverlayPlacement;
  modelUsed: string;
  generatedAt: string;
  status: "idle" | "generating" | "ready" | "error";
  errorMessage?: string;
  isSample?: boolean;
}

export interface Campaign {
  id: string;
  title: string;
  goal: string;
  productDescription: string;
  visualStyleLock: string;
  artDirectionSummary: string;
  selectedMediumIds: string[];
  shots: CampaignShot[];
  model: NanoBananaModel;
  resolution: ImageResolution;
  consistencyLock: boolean;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export type AppView = "studio" | "board" | "brand-kit" | "campaigns";
