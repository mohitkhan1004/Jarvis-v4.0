export function formatModelName(modelId: string | undefined): string {
  if (!modelId) return "Unknown";
  if (modelId === "backup") return "Backup";
  if (modelId === "offline-safe-mode" || modelId === "offline" || modelId === "local-simulation") return "Local Fallback";
  
  if (modelId === "gemini-3.8-flash") return "3.8 Flash";
  if (modelId === "gemini-3.7-flash") return "3.7 Flash";
  if (modelId === "gemini-3.6-flash") return "3.6 Flash";
  if (modelId === "gemini-3.5-flash") return "3.5 Flash";
  if (modelId === "gemini-3-flash-preview") return "3 Flash Preview";
  if (modelId === "gemini-3.5-flash-lite") return "3.5 Flash Lite";
  if (modelId === "gemini-3.1-flash-lite") return "3.1 Flash Lite";
  if (modelId === "gemini-2.5-flash-lite") return "2.5 Flash Lite";
  if (modelId === "gemini-2.5-flash") return "2.5 Flash";
  if (modelId === "gemini-3.1-pro" || modelId === "gemini-3.1-pro-preview") return "3.1 Pro";
  if (modelId === "gemini-2.5-pro") return "2.5 Pro";
  if (modelId === "gemini-3.1-flash-lite-image") return "3.1 Flash Lite Image";
  if (modelId === "gemini-3.1-flash-image") return "3.1 Flash Image";
  if (modelId === "gemini-3.1-flash-live-preview") return "3.1 Flash Live";
  if (modelId === "gemini-3.8-live") return "3.8 Live";
  if (modelId === "imagen-3.0-generate-001") return "Imagen 3";
  if (modelId === "pollinations-flux") return "Flux AI";
  if (modelId === "gemini-image-core") return "Image Engine";

  const match = modelId.match(/gemini-(\d+\.\d+)-(flash-lite|flash|pro)/);
  if (match) {
    const version = match[1];
    const type = match[2].replace("-", " ").replace(/\b\w/g, l => l.toUpperCase());
    return `${version} ${type}`;
  }
  return modelId;
}
