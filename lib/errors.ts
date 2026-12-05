export type ErrorContext = "ai" | "export" | "storage" | "file" | "network";

export function friendlyError(error: unknown, context: ErrorContext): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");

  if (context === "ai") {
    if (/NO_JSON|invalid json|Unexpected token/i.test(raw)) {
      return "AI ka dimaag thoda ghoom gaya — prompt thoda aur clear karke ek baar phir bhejo.";
    }
    if (/429|rate limit|too many/i.test(raw)) {
      return "AI thoda overload hai, slow ho gaya. 20-30 second ruk ke dobara try karo.";
    }
    if (/401|403|invalid.*key|incorrect.*key/i.test(raw)) {
      return "Key lag gayi hai galat — Settings me apni Groq ya Gemini key dobara check karo.";
    }
    if (/Failed to fetch|NetworkError|Load failed|ECONNREFUSED/i.test(raw)) {
      return "Internet masla hai — connection check karo, phir ek baar phir bhejo.";
    }
    if (/quota|resource exhausted|limit/i.test(raw)) {
      return "Free quota khatam ho gaya ya thoda zyada chat ho gaya. Kuch der baad try karo.";
    }
    return "AI call fail ho gaya, par kuch toota nahi. Thodi der baad dobara try karo.";
  }

  if (context === "export") {
    if (/EXPORT_NO_STREAM|captureStream/i.test(raw)) {
      return "Is browser me recording band hai — Chrome/Edge me try karo.";
    }
    if (/EXPORT_NO_VIDEO/i.test(raw)) {
      return "Video abhi ready nahi hai — player load hone thoda wait karo, phir dobara export karo.";
    }
    if (/NotAllowedError|Permission denied/i.test(raw)) {
      return "Browser ne recording mana — address bar ke aage ke icon se allow karo.";
    }
    if (/EXPORT_CANCELLED/i.test(raw)) return "Ruk gaya, kuch lost nahi hua.";
    return "Export fail ho gaya, par kuch nahi kharab hua. Dheere se dobara try karo.";
  }

  if (context === "file") {
    if (/too large|file too|MAX_SIZE/i.test(raw)) {
      return "Yeh file thodi bahut bhari hai — chhoti clip try karein.";
    }
    return "Is file ka prompt nahi bana paya — format ya size check karo.";
  }

  if (context === "storage") {
    return "Device ki yaad se bhar nahi paaya — kuch purana projects clear karke try karo.";
  }

  return "Kuch chalta nahi laga — dobara try karo. Agar phir hi bhi ata hai toh batao.";
}
