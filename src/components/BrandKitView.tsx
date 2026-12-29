import React, { useRef } from "react";
import { Trash2, Upload } from "lucide-react";
import type { BrandProfile } from "../types/brand";
import { fileToDataUrl } from "../lib/mediaUtils";

interface BrandKitViewProps {
  brand: BrandProfile;
  onChange: (next: BrandProfile) => void;
  onResetSample: () => void;
}

export const BrandKitView: React.FC<BrandKitViewProps> = ({
  brand,
  onChange,
  onResetSample,
}) => {
  const anchorInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (
    file: File | undefined,
    field: "anchor" | "logo"
  ) => {
    if (!file) return;
    const { dataUrl, mimeType } = await fileToDataUrl(file);
    if (field === "anchor") {
      onChange({ ...brand, anchorImageUrl: dataUrl, anchorImageMime: mimeType });
    } else {
      onChange({ ...brand, logoImageUrl: dataUrl, logoImageMime: mimeType });
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] px-6 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#5C5C57]">Identity & Reference Lock</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#141413]">
            Brand Kit
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#5C5C57]">
            Every shot generated across social, WhatsApp, email, and print inherits these visual
            rules, colors, and reference images automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetSample}
          className="rounded-lg border border-[#E4E4E0] bg-white px-4 py-2 text-xs font-medium text-[#141413] studio-transition hover:bg-[#EFEFEB] whitespace-nowrap shrink-0"
        >
          Load Solis Sample Kit
        </button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left column: Visual identity inputs */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-xl border border-[#E4E4E0] bg-white p-6">
            <h2 className="text-sm font-semibold text-[#141413]">Core Identity</h2>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#5C5C57]">Brand Name</span>
                <input
                  type="text"
                  value={brand.name}
                  onChange={(e) => onChange({ ...brand, name: e.target.value })}
                  placeholder="e.g. Solis"
                  className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-2 text-sm text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#5C5C57]">
                  Social Handle
                </span>
                <input
                  type="text"
                  value={brand.handle}
                  onChange={(e) => onChange({ ...brand, handle: e.target.value })}
                  placeholder="e.g. @solisbotanicals"
                  className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-2 text-sm text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#5C5C57]">Industry</span>
                <input
                  type="text"
                  value={brand.industry}
                  onChange={(e) => onChange({ ...brand, industry: e.target.value })}
                  placeholder="e.g. Botanical Skincare"
                  className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-2 text-sm text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#5C5C57]">Tagline</span>
                <input
                  type="text"
                  value={brand.tagline}
                  onChange={(e) => onChange({ ...brand, tagline: e.target.value })}
                  placeholder="Short memorable line"
                  className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-2 text-sm text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            <label className="mt-4 block">
              <span className="mb-1.5 block text-xs font-medium text-[#5C5C57]">
                Tone of Voice
              </span>
              <input
                type="text"
                value={brand.voice}
                onChange={(e) => onChange({ ...brand, voice: e.target.value })}
                placeholder="e.g. Warm, tactile, crisp, understated"
                className="w-full rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] px-3 py-2 text-sm text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[#E4E4E0] bg-white p-6">
            <h2 className="text-sm font-semibold text-[#141413]">Color System</h2>
            <p className="mt-1 text-xs text-[#5C5C57]">
              Used across overlay buttons, mockups, and art direction prompts.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                { key: "primaryColor" as const, label: "Primary Ink" },
                { key: "secondaryColor" as const, label: "Surface Tone" },
                { key: "accentColor" as const, label: "Focal Accent" },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-3 rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] p-2.5"
                >
                  <input
                    type="color"
                    value={brand[item.key]}
                    onChange={(e) => onChange({ ...brand, [item.key]: e.target.value })}
                    className="h-9 w-9 shrink-0 cursor-pointer rounded border border-[#E4E4E0] bg-transparent"
                  />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-[#5C5C57]">
                      {item.label}
                    </span>
                    <input
                      type="text"
                      value={brand[item.key]}
                      onChange={(e) => onChange({ ...brand, [item.key]: e.target.value })}
                      className="w-full bg-transparent font-mono text-xs text-[#141413] uppercase focus:outline-none"
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E4E0] bg-white p-6">
            <h2 className="text-sm font-semibold text-[#141413]">Visual Style Bible</h2>
            <p className="mt-1 text-xs text-[#5C5C57]">
              Describe packaging details, materials, lighting angle, and mood so Nano-Banana keeps
              every medium shot inside the same photography world.
            </p>
            <textarea
              rows={4}
              value={brand.visualStyle}
              onChange={(e) => onChange({ ...brand, visualStyle: e.target.value })}
              placeholder="e.g. Matte glass bottle with brass cap on limestone plinth, warm late afternoon window shadows, subtle botanical prop..."
              className="mt-4 w-full resize-none rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] p-3 text-sm leading-relaxed text-[#141413] focus:border-[#1F4BFF] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Right column: Anchor Reference Photo & Logo */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-[#E4E4E0] bg-white p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#141413]">Anchor Product Photo</h2>
                <p className="mt-1 text-xs text-[#5C5C57]">
                  Sent as a visual reference on every shot to lock exact shape, label, and color.
                </p>
              </div>
              {brand.anchorImageUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ ...brand, anchorImageUrl: "", anchorImageMime: "" })}
                  className="rounded-md p-1.5 text-[#5C5C57] studio-transition hover:bg-[#EFEFEB] hover:text-[#B91C1C]"
                  aria-label="Remove anchor photo"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <input
              ref={anchorInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files?.[0], "anchor")}
            />

            {brand.anchorImageUrl ? (
              <div className="mt-4 space-y-3">
                <div className="overflow-hidden rounded-lg border border-[#E4E4E0] bg-[#EFEFEB]">
                  <img
                    src={brand.anchorImageUrl}
                    alt={`${brand.name} anchor reference`}
                    referrerPolicy="no-referrer"
                    className="aspect-square w-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => anchorInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E4E4E0] bg-white px-4 py-2 text-xs font-medium text-[#141413] studio-transition hover:bg-[#EFEFEB]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Replace Anchor Photo
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => anchorInputRef.current?.click()}
                className="mt-4 flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#C9C9C2] bg-[#FAF9F7] px-6 text-center studio-transition hover:border-[#1F4BFF] hover:bg-[#1F4BFF]/[0.03]"
              >
                <Upload className="h-5 w-5 text-[#5C5C57]" />
                <span className="text-xs font-semibold text-[#141413]">
                  Upload product or mood reference
                </span>
                <span className="text-[11px] text-[#5C5C57]">PNG, JPG, or WebP</span>
              </button>
            )}
          </div>

          <div className="rounded-xl border border-[#E4E4E0] bg-white p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#141413]">Logo Mark (Optional)</h2>
                <p className="mt-1 text-xs text-[#5C5C57]">
                  Include a clean logo or packaging emblem for extra continuity.
                </p>
              </div>
              {brand.logoImageUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ ...brand, logoImageUrl: "", logoImageMime: "" })}
                  className="rounded-md p-1.5 text-[#5C5C57] studio-transition hover:bg-[#EFEFEB] hover:text-[#B91C1C]"
                  aria-label="Remove logo"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files?.[0], "logo")}
            />

            {brand.logoImageUrl ? (
              <div className="mt-4 flex items-center gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E4E4E0] bg-[#FAF9F7] p-2">
                  <img
                    src={brand.logoImageUrl}
                    alt={`${brand.name} logo`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="rounded-lg border border-[#E4E4E0] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] studio-transition hover:bg-[#EFEFEB]"
                >
                  Replace Logo
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#C9C9C2] bg-[#FAF9F7] px-4 py-5 text-xs font-medium text-[#141413] studio-transition hover:border-[#1F4BFF] hover:bg-[#1F4BFF]/[0.03]"
              >
                <Upload className="h-4 w-4 text-[#5C5C57]" />
                Upload logo image
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
