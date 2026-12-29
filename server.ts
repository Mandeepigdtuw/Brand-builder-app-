import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: 180_000,
    headers: { "User-Agent": "aistudio-build" },
  },
});

const ALLOWED_IMAGE_MODELS = new Set([
  "gemini-3.1-flash-lite-image",
  "gemini-nano-banana-3",
]);

const ALLOWED_ASPECT_RATIOS = new Set([
  "1:1",
  "2:3",
  "3:2",
  "3:4",
  "4:3",
  "4:5",
  "5:4",
  "9:16",
  "16:9",
  "21:9",
]);

const ALLOWED_IMAGE_SIZES = new Set(["1K", "2K", "4K"]);

interface ReferenceImageInput {
  data: string;
  mimeType: string;
  role?: "anchor" | "previous_shot" | "logo";
}

interface MediumRequest {
  id: string;
  label: string;
  aspectRatio: string;
  description: string;
}

function getReadableError(err: unknown): { status: number; message: string; code?: string } {
  const errorObj = err as {
    status?: number;
    statusCode?: number;
    message?: string;
    code?: string;
    error?: { code?: number; status?: string; message?: string };
  };

  const rawMessage =
    errorObj?.error?.message ||
    errorObj?.message ||
    "Unexpected error while calling Gemini API.";
  const numericStatus =
    typeof errorObj?.status === "number"
      ? errorObj.status
      : typeof errorObj?.statusCode === "number"
        ? errorObj.statusCode
        : typeof errorObj?.error?.code === "number"
          ? errorObj.error.code
          : 500;

  const status = numericStatus >= 400 && numericStatus < 600 ? numericStatus : 500;

  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message:
        "Quota limit reached for the Nano-Banana image model on the current API key. Wait a moment and retry, or select a billing-enabled API key in Settings > Secrets.",
    };
  }

  if (
    status === 403 ||
    rawMessage.includes("PERMISSION_DENIED") ||
    rawMessage.includes("API_KEY_INVALID")
  ) {
    return {
      status: status === 403 ? 403 : 400,
      code: "API_KEY_ERROR",
      message:
        "API key permission or validation error. Please check your GEMINI_API_KEY in Settings > Secrets.",
    };
  }

  return { status, message: rawMessage };
}

function sanitizeBase64(input: string): string {
  const trimmed = input.trim();
  const commaIdx = trimmed.indexOf(",");
  if (trimmed.startsWith("data:") && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1);
  }
  return trimmed;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  /**
   * Generate a cohesive campaign visual lock + tailored copy across selected mediums
   * using gemini-helium with structured JSON output.
   */
  app.post("/api/gemini/brief", async (req, res) => {
    try {
      const { brand, campaignTitle, campaignGoal, productDescription, selectedMediums } =
        req.body as {
          brand?: {
            name?: string;
            industry?: string;
            tagline?: string;
            voice?: string;
            primaryColor?: string;
            secondaryColor?: string;
            accentColor?: string;
            visualStyle?: string;
            handle?: string;
          };
          campaignTitle?: string;
          campaignGoal?: string;
          productDescription?: string;
          selectedMediums?: MediumRequest[];
        };

      if (!campaignGoal?.trim() && !productDescription?.trim()) {
        res.status(400).json({ error: "Please provide a campaign goal or product description." });
        return;
      }

      const mediums = Array.isArray(selectedMediums) && selectedMediums.length > 0
        ? selectedMediums
        : [
            {
              id: "instagram_post",
              label: "Instagram Post",
              aspectRatio: "4:5",
              description: "Scroll-stopping social feed post",
            },
          ];

      const systemInstruction = `You are a senior creative director and commercial art director.
Your job is to craft ONE razor-sharp, visually unified campaign brief so that every marketing image generated across different mediums (Instagram, WhatsApp, Billboard, Email, Print) looks like it came from the EXACT same studio photoshoot.

Rules:
- Describe concrete physical objects, surface materials, lighting direction, shadows, lens feel, color harmony, and exact product packaging details in visualStyleLock.
- Keep copy punchy, editorial, and ready to publish immediately. No cliché buzzwords.
- Tailor WhatsApp messages to be friendly, concise, scannable, with natural spacing and a direct CTA.
- Do not include markdown fences or commentary—return strict JSON matching the schema.`;

      const userPrompt = `Brand Name: ${brand?.name || "Untitled Brand"}
Industry: ${brand?.industry || "Consumer Brand"}
Tagline: ${brand?.tagline || ""}
Brand Handle: ${brand?.handle || ""}
Brand Voice: ${brand?.voice || "Modern, confident, crisp"}
Brand Colors: Primary ${brand?.primaryColor || "#141413"}, Secondary ${brand?.secondaryColor || "#F7F7F5"}, Accent ${brand?.accentColor || "#1F4BFF"}
Brand Visual Style Notes: ${brand?.visualStyle || "Clean editorial studio photography"}

Campaign Title: ${campaignTitle || "Seasonal Launch"}
Campaign Goal / Offer: ${campaignGoal || ""}
Product / Subject to feature: ${productDescription || ""}

Target Mediums to design for:
${mediums.map((m) => `- id: "${m.id}" | label: "${m.label}" | aspectRatio: "${m.aspectRatio}" | context: "${m.description}"`).join("\n")}

Produce:
1. A locked "visualStyleLock" paragraph specifying the exact hero product appearance, label details, surface/prop materials, lighting angle, shadow quality, color grading, and backdrop tone so every shot matches.
2. A concise "artDirectionSummary" (1 sentence describing the campaign look).
3. One entry in "shots" for every target medium id listed above, with:
   - mediumId (exact match)
   - headline (short 3-6 words, ready for overlay)
   - subcopy (1 crisp sentence, under 16 words)
   - ctaText (2-3 words, e.g. "Shop now", "Claim offer", "Order today")
   - caption (ready-to-post caption; for WhatsApp use conversational formatting with line breaks; for Instagram include 2-3 clean hashtags at the end)
   - shotPrompt (medium-specific camera framing, composition, negative space placement for headline, and props that obey the visualStyleLock exactly).`;

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              visualStyleLock: {
                type: "string",
                description: "Concrete shared visual bible keeping every shot consistent.",
              },
              artDirectionSummary: {
                type: "string",
                description: "One-line summary of the campaign visual world.",
              },
              shots: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    mediumId: { type: "string" },
                    headline: { type: "string" },
                    subcopy: { type: "string" },
                    ctaText: { type: "string" },
                    caption: { type: "string" },
                    shotPrompt: { type: "string" },
                  },
                  required: ["mediumId", "headline", "subcopy", "ctaText", "caption", "shotPrompt"],
                },
              },
            },
            required: ["visualStyleLock", "artDirectionSummary", "shots"],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "No campaign brief text returned from Gemini." });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const readable = getReadableError(err);
      res.status(readable.status).json({ error: readable.message, code: readable.code });
    }
  });

  /**
   * Generate or edit a single marketing shot using Nano-Banana image models
   * with multi-image reference locking for consistent brand shoots.
   */
  app.post("/api/gemini/generate-shot", async (req, res) => {
    try {
      const {
        model: requestedModel,
        aspectRatio: requestedRatio,
        imageSize: requestedSize,
        brandName,
        brandColors,
        visualStyleLock,
        mediumLabel,
        shotPrompt,
        editInstruction,
        referenceImages,
        includeCleanTextSpace,
      } = req.body as {
        model?: string;
        aspectRatio?: string;
        imageSize?: string;
        brandName?: string;
        brandColors?: { primary?: string; secondary?: string; accent?: string };
        visualStyleLock?: string;
        mediumLabel?: string;
        shotPrompt?: string;
        editInstruction?: string;
        referenceImages?: ReferenceImageInput[];
        includeCleanTextSpace?: boolean;
      };

      const model = ALLOWED_IMAGE_MODELS.has(requestedModel || "")
        ? (requestedModel as string)
        : "gemini-3.1-flash-lite-image";

      const aspectRatio = ALLOWED_ASPECT_RATIOS.has(requestedRatio || "")
        ? (requestedRatio as string)
        : "1:1";

      const imageSize = ALLOWED_IMAGE_SIZES.has(requestedSize || "")
        ? (requestedSize as string)
        : "1K";

      if (!shotPrompt?.trim() && !editInstruction?.trim()) {
        res.status(400).json({ error: "A shot prompt or edit instruction is required." });
        return;
      }

      const validRefs = (Array.isArray(referenceImages) ? referenceImages : [])
        .filter((r) => r && typeof r.data === "string" && r.data.length > 0)
        .slice(0, 4);

      const inputBlocks: Array<
        | { type: "image"; data: string; mime_type: string }
        | { type: "text"; text: string }
      > = [];

      const refLabels: string[] = [];
      for (let i = 0; i < validRefs.length; i++) {
        const ref = validRefs[i];
        const mime =
          ref.mimeType === "image/png" ||
          ref.mimeType === "image/jpeg" ||
          ref.mimeType === "image/webp"
            ? ref.mimeType
            : "image/jpeg";
        inputBlocks.push({
          type: "image",
          data: sanitizeBase64(ref.data),
          mime_type: mime,
        });
        if (ref.role === "anchor") {
          refLabels.push(`Reference image ${i + 1}: Brand Hero Product / Anchor Reference`);
        } else if (ref.role === "logo") {
          refLabels.push(`Reference image ${i + 1}: Brand Logo / Packaging Mark`);
        } else {
          refLabels.push(
            `Reference image ${i + 1}: Previous Campaign Shot (match exact lighting, palette, product, and studio mood)`
          );
        }
      }

      const colorSummary = brandColors
        ? `Primary ${brandColors.primary || "#141413"}, Secondary ${brandColors.secondary || "#F7F7F5"}, Accent ${brandColors.accent || "#1F4BFF"}`
        : "Balanced editorial palette";

      const promptParts: string[] = [];
      if (refLabels.length > 0) {
        promptParts.push(
          `CONSISTENCY REFERENCES PROVIDED:\n${refLabels.join("\n")}\n\nCRITICAL: Maintain strict visual continuity with the reference image(s). Keep the exact same product silhouette, material, label typography ("${brandName || ""}"), color palette, lighting direction, and tactile world across this shot.`
        );
      }

      if (editInstruction?.trim()) {
        promptParts.push(
          `EDIT REQUEST: Apply this refinement precisely while keeping the rest of the brand world and product identical:\n${editInstruction.trim()}`
        );
      } else {
        promptParts.push(
          `CREATE AN EYE-CATCHING, READY-TO-USE COMMERCIAL PHOTOGRAPH FOR: ${mediumLabel || "Marketing Medium"} (${aspectRatio}).`
        );
        if (visualStyleLock?.trim()) {
          promptParts.push(`BRAND VISUAL BIBLE (LOCKED):\n${visualStyleLock.trim()}`);
        }
        promptParts.push(`BRAND PALETTE: ${colorSummary}.`);
        if (shotPrompt?.trim()) {
          promptParts.push(`COMPOSITION & ART DIRECTION FOR THIS SHOT:\n${shotPrompt.trim()}`);
        }
      }

      if (includeCleanTextSpace !== false) {
        promptParts.push(
          "Leave clean, uncluttered breathing room / negative space so headline typography overlays effortlessly. Do NOT bake garbled random watermarks or messy extra text into the image. Ultra-sharp, editorial commercial photography quality, ready for immediate publication."
        );
      } else {
        promptParts.push(
          "Ultra-sharp, eye-catching editorial commercial photography quality, ready for immediate publication. No watermarks or distorted text."
        );
      }

      inputBlocks.push({
        type: "text",
        text: promptParts.join("\n\n"),
      });

      const responseFormat: {
        type: "image";
        aspect_ratio: string;
        image_size?: string;
      } = {
        type: "image",
        aspect_ratio: aspectRatio,
      };

      if (model === "gemini-nano-banana-3") {
        responseFormat.image_size = imageSize;
      }

      const interaction = await ai.interactions.create({
        model,
        input: inputBlocks,
        response_format: responseFormat,
        store: false,
      });

      let outputImage = interaction.output_image;
      if (!outputImage?.data) {
        for (const step of interaction.steps ?? []) {
          if (step.type === "model_output") {
            const found = step.content?.find(
              (c): c is { type: "image"; data?: string; mime_type?: string } =>
                c.type === "image" && Boolean((c as { data?: string }).data)
            );
            if (found?.data) {
              outputImage = found;
              break;
            }
          }
        }
      }

      if (!outputImage?.data) {
        res.status(502).json({
          error: `No image was returned by ${model} (status: ${interaction.status ?? "unknown"}).`,
        });
        return;
      }

      const mimeType = outputImage.mime_type || "image/png";
      const imageDataUrl = `data:${mimeType};base64,${outputImage.data}`;

      res.json({
        imageDataUrl,
        mimeType,
        modelUsed: model,
        aspectRatio,
      });
    } catch (err) {
      const readable = getReadableError(err);
      res.status(readable.status).json({ error: readable.message, code: readable.code });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
        watch: process.env.DISABLE_HMR === "true" ? null : {},
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Brand Builder server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
