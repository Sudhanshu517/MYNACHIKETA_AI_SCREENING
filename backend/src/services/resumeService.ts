import axios from 'axios';
import fs from 'fs';
import path from 'path';
import os from 'os';
import pdfParse from 'pdf-parse';

// ─────────────────────────────────────────────────────────────────────────────
// Google Drive URL Conversion
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Converts a Google Drive sharing link into a direct download URL.
 * Handles:
 *   • /file/d/<id>/view  (standard share link)
 *   • /open?id=<id>      (alternative share format)
 *
 * The `confirm=t` parameter bypasses the virus-scan warning page that Google
 * shows for large files, which would otherwise return an HTML page instead of
 * the actual PDF.
 */
function convertGoogleDriveUrl(url: string): string {
  const viewMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (viewMatch) {
    return `https://drive.google.com/uc?export=download&confirm=t&id=${viewMatch[1]}`;
  }

  const openMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (openMatch) {
    return `https://drive.google.com/uc?export=download&confirm=t&id=${openMatch[1]}`;
  }

  return url; // Not a Drive link we recognise — return as-is
}

// ─────────────────────────────────────────────────────────────────────────────
// PDF Magic Byte Validation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns true if the buffer starts with the PDF magic bytes (%PDF-).
 * This lets us detect when we accidentally downloaded an HTML page
 * (e.g. Google Drive's virus-scan gate) instead of the actual PDF.
 */
function isValidPdf(buffer: Buffer): boolean {
  return buffer.length > 4 && buffer.toString('ascii', 0, 5) === '%PDF-';
}

// ─────────────────────────────────────────────────────────────────────────────
// Download
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Downloads a file from `url` to a temp path.
 * - Converts Google Drive sharing links to direct download URLs.
 * - Validates that the response is actually a PDF (not an HTML page).
 * - Retries once on network failure.
 * Returns the temp file path on success.
 */
async function downloadPdf(url: string): Promise<string> {
  const isGoogleDrive = url.includes('drive.google.com');
  const downloadUrl = isGoogleDrive ? convertGoogleDriveUrl(url) : url;

  console.log(`[Resume] Downloading from: ${downloadUrl}`);

  const tempPath = path.join(os.tmpdir(), `resume_${Date.now()}.pdf`);

  const attempt = async (): Promise<void> => {
    const response = await axios.get<ArrayBuffer>(downloadUrl, {
      responseType: 'arraybuffer',
      timeout: 30000,
      headers: { 'User-Agent': 'Mozilla/5.0' },
      maxRedirects: 10,
    });

    const contentType = response.headers['content-type'] as string | undefined;
    const fileSize = Buffer.byteLength(response.data as ArrayBuffer);

    console.log(`[Resume] HTTP ${response.status} | Content-Type: ${contentType ?? 'unknown'} | Size: ${fileSize} bytes`);

    const buffer = Buffer.from(response.data as ArrayBuffer);

    // Guard: if we got an HTML page, the URL probably needs authentication
    // or the Google Drive virus-scan gate wasn't bypassed
    if (contentType && contentType.includes('text/html')) {
      throw new Error(
        `Server returned an HTML page instead of a PDF. ` +
        `This usually means the link requires login or Google Drive's virus-scan page is blocking the download. ` +
        `Content-Type: ${contentType}`
      );
    }

    // Guard: verify PDF magic bytes (%PDF-) to catch non-HTML non-PDF responses
    if (!isValidPdf(buffer)) {
      const preview = buffer.toString('utf8', 0, Math.min(200, buffer.length)).replace(/\n/g, ' ');
      throw new Error(
        `Downloaded file is not a valid PDF (magic bytes missing). ` +
        `First 200 bytes: "${preview}"`
      );
    }

    fs.writeFileSync(tempPath, buffer);
    console.log(`[Resume] PDF downloaded and validated (${fileSize} bytes)`);
  };

  try {
    await attempt();
  } catch (firstErr) {
    console.warn(`[Resume] First download attempt failed: ${(firstErr as Error).message}. Retrying…`);
    try {
      await attempt();
    } catch (secondErr) {
      throw new Error(`Download failed after 2 attempts: ${(secondErr as Error).message}`);
    }
  }

  return tempPath;
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Downloads a resume PDF and extracts its text content.
 *
 * Returns empty string if:
 *   • The resume link is empty/missing
 *   • The download fails
 *   • pdf-parse fails
 *
 * In all failure cases we log the exact reason. We do NOT throw — Gemini can
 * still evaluate the candidate using their profile data alone.
 */
export async function downloadAndParseResume(resumeLink: string): Promise<string> {
  if (!resumeLink || resumeLink.trim() === '') {
    console.log('[Resume] No resume link provided — skipping download.');
    return '';
  }

  let tempPath: string | null = null;

  try {
    tempPath = await downloadPdf(resumeLink);

    const buffer = fs.readFileSync(tempPath);
    const parsed = await pdfParse(buffer);
    const text = parsed.text.trim();

    console.log(`[Resume] PDF parsed successfully — ${text.length} characters extracted.`);

    if (process.env.NODE_ENV === 'development' && text.length > 0) {
      console.log(`[Resume] First 300 chars: "${text.slice(0, 300).replace(/\n/g, ' ')}"`);
    }

    if (text.length === 0) {
      console.warn('[Resume] PDF parsed but extracted 0 characters — may be image-based or empty.');
    }

    return text;
  } catch (err) {
    console.error(`[Resume] Failed to download or parse resume: ${(err as Error).message}`);
    return '';
  } finally {
    if (tempPath && fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
  }
}
