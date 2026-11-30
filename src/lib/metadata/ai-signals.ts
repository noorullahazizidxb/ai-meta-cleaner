export interface AiSignalRule {
  id: string;
  label: string;
  test: (text: string) => boolean;
}

const AI_TOOL_NAMES_PATTERN =
  /\b(?:Stable Diffusion|Midjourney|DALL[·-]E|OpenAI|Adobe Firefly|Firefly|Imagen|Gemini|SynthID|NovelAI|InvokeAI|Automatic1111|Fooocus|Leonardo|Ideogram|Flux|GPT-4o|Sora|ComfyUI)\b/i;

export const AI_SIGNAL_RULES: readonly AiSignalRule[] = [
  {
    id: "trainedAlgorithmicMedia",
    label: "IPTC DigitalSourceType: trainedAlgorithmicMedia",
    test: (text) => /trainedAlgorithmicMedia/i.test(text),
  },
  {
    id: "compositeWithTrainedAlgorithmicMedia",
    label: "IPTC DigitalSourceType: compositeWithTrainedAlgorithmicMedia",
    test: (text) => /compositeWithTrainedAlgorithmicMedia/i.test(text),
  },
  {
    id: "algorithmicMedia",
    label: "IPTC DigitalSourceType: algorithmicMedia",
    test: (text) => /algorithmicMedia/i.test(text),
  },
  {
    id: "c2pa",
    label: "C2PA Content Credentials marker",
    test: (text) => /\bc2pa\b/i.test(text) || /c2pa/i.test(text),
  },
  {
    id: "jumbf",
    label: "JUMBF Content Credentials box",
    test: (text) => /jumbf/i.test(text),
  },
  {
    id: "contentcredentials",
    label: "Content Credentials marker",
    test: (text) => /contentcredentials/i.test(text),
  },
  {
    id: "xmp-creatortool-ai",
    label: "xmp:CreatorTool references AI generator",
    test: (text) =>
      /xmp:CreatorTool[^<\n]*?(?:Stable Diffusion|Midjourney|DALL[·-]E|OpenAI|Adobe Firefly|Firefly|Imagen|Gemini|SynthID|NovelAI|InvokeAI|Automatic1111|Fooocus|Leonardo|Ideogram|Flux|GPT-4o|Sora|ComfyUI)/i.test(
        text
      ),
  },
  {
    id: "photoshop-generative",
    label: "Adobe Photoshop Generative metadata",
    test: (text) => /photoshop:[^\n]*generative/i.test(text),
  },
  {
    id: "generative-fill",
    label: "Generative Fill marker",
    test: (text) => /Generative Fill/i.test(text),
  },
  {
    id: "sd-parameters",
    label: "Stable Diffusion generation parameters (Steps / Sampler / CFG scale)",
    test: (text) =>
      /\bSteps:\s*\d+/i.test(text) &&
      (/\bSampler:/i.test(text) || /\bCFG scale:/i.test(text)),
  },
  {
    id: "negative-prompt",
    label: "Negative prompt metadata",
    test: (text) => /Negative prompt/i.test(text),
  },
  {
    id: "sd-metadata",
    label: "sd-metadata marker",
    test: (text) => /sd-metadata/i.test(text),
  },
  {
    id: "comfyui-json",
    label: "ComfyUI prompt/workflow JSON metadata",
    test: (text) =>
      (/"class_type"\s*:/.test(text) && /"inputs"\s*:/.test(text)) ||
      (/"nodes"\s*:/.test(text) && /"links"\s*:/.test(text)) ||
      (/^(?:prompt|workflow)\s*[:=]\s*\{/im.test(text) &&
        /"(?:class_type|nodes|inputs|links|KSampler)"/i.test(text)),
  },
  {
    id: "stable-diffusion",
    label: "Stable Diffusion marker",
    test: (text) => /Stable Diffusion/i.test(text),
  },
  {
    id: "midjourney",
    label: "Midjourney marker",
    test: (text) => /Midjourney/i.test(text),
  },
  {
    id: "dalle",
    label: "DALL-E / OpenAI marker",
    test: (text) => /DALL[·-]E|\bOpenAI\b/i.test(text),
  },
  {
    id: "adobe-firefly",
    label: "Adobe Firefly marker",
    test: (text) => /Adobe Firefly|\bFirefly\b/i.test(text),
  },
  {
    id: "imagen",
    label: "Google Imagen marker",
    test: (text) => /\bImagen\b/i.test(text),
  },
  {
    id: "gemini",
    label: "Gemini AI marker",
    test: (text) => /\bGemini\b/i.test(text),
  },
  {
    id: "synthid",
    label: "SynthID watermark/metadata marker",
    test: (text) => /SynthID/i.test(text),
  },
  {
    id: "novelai",
    label: "NovelAI marker",
    test: (text) => /NovelAI/i.test(text),
  },
  {
    id: "invokeai",
    label: "InvokeAI marker",
    test: (text) => /InvokeAI/i.test(text),
  },
  {
    id: "automatic1111",
    label: "Automatic1111 marker",
    test: (text) => /Automatic1111/i.test(text),
  },
  {
    id: "fooocus",
    label: "Fooocus marker",
    test: (text) => /Fooocus/i.test(text),
  },
  {
    id: "leonardo",
    label: "Leonardo AI marker",
    test: (text) => /\bLeonardo\b/i.test(text),
  },
  {
    id: "ideogram",
    label: "Ideogram marker",
    test: (text) => /\bIdeogram\b/i.test(text),
  },
  {
    id: "flux",
    label: "Flux AI marker",
    test: (text) => /\bFlux\b/i.test(text),
  },
  {
    id: "gpt-4o",
    label: "GPT-4o marker",
    test: (text) => /GPT-4o/i.test(text),
  },
  {
    id: "sora",
    label: "Sora AI marker",
    test: (text) => /\bSora\b/i.test(text),
  },
  {
    id: "ai-generated",
    label: "ai_generated marker",
    test: (text) => /ai_generated/i.test(text),
  },
  {
    id: "made-with-ai",
    label: "Made with AI marker",
    test: (text) => /Made with AI/i.test(text),
  },
];

export const AI_SIGNAL_MARKERS: readonly string[] = [
  "trainedAlgorithmicMedia",
  "compositeWithTrainedAlgorithmicMedia",
  "algorithmicMedia",
  "c2pa",
  "jumbf",
  "contentcredentials",
  "Stable Diffusion",
  "sd-metadata",
  "Negative prompt",
  "Midjourney",
  "DALL-E",
  "DALL·E",
  "OpenAI",
  "Adobe Firefly",
  "Firefly",
  "Imagen",
  "Gemini",
  "SynthID",
  "NovelAI",
  "InvokeAI",
  "Automatic1111",
  "Fooocus",
  "Leonardo",
  "Ideogram",
  "Flux",
  "Generative Fill",
  "ai_generated",
  "Made with AI",
  "GPT-4o",
  "Sora",
];

export function detectAiSignal(text: string): {
  aiSignal: boolean;
  reason?: string;
} {
  if (!text) {
    return { aiSignal: false };
  }
  for (const rule of AI_SIGNAL_RULES) {
    if (rule.test(text)) {
      return { aiSignal: true, reason: rule.label };
    }
  }
  if (AI_TOOL_NAMES_PATTERN.test(text)) {
    return { aiSignal: true, reason: "AI generator tool reference" };
  }
  return { aiSignal: false };
}
