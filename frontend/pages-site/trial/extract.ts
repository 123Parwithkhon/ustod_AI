/** Читает текст из PDF и DOCX прямо в браузере. Ограничения те же, что на сервере. */
import { strFromU8, unzipSync } from "fflate";

import { basePath } from "../base-path";
import { TrialError } from "./error";

const MIN_TEXT = 200;
const MAX_TEXT = 300_000;
const MAX_PAGES = 1000;
const MAX_FILE = 20 * 1024 * 1024;
const MAX_XML = 50 * 1024 * 1024;

function readDocx(data: Uint8Array): string {
  const name = "word/document.xml";
  const files = unzipSync(data, {
    filter: (file) => {
      if (file.name !== name) return false;
      if (file.originalSize > MAX_XML) throw new TrialError(413, "file_too_large");
      return true;
    },
  });
  if (!files[name]) throw new TrialError(415, "file_type");
  const xml = new DOMParser().parseFromString(strFromU8(files[name]), "application/xml");
  return [...xml.getElementsByTagNameNS("*", "p")]
    .map((paragraph) => [...paragraph.getElementsByTagNameNS("*", "t")].map((node) => node.textContent).join(""))
    .join("\n");
}

async function readPdf(data: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = `${basePath}/pdf.worker.min.mjs`;
  const task = pdfjs.getDocument({ data });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PAGES) throw new TrialError(422, "text_too_long");
    const pages: string[] = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const { items } = await (await pdf.getPage(number)).getTextContent();
      pages.push(items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""));
    }
    return pages.join("\n");
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") throw new TrialError(422, "file_protected");
    throw error;
  } finally {
    await task.destroy();
  }
}

export async function extractText(file: File): Promise<{ type: "pdf" | "docx"; text: string }> {
  if (file.size > MAX_FILE) throw new TrialError(413, "file_too_large");
  const data = new Uint8Array(await file.arrayBuffer());
  const start = String.fromCharCode(...data.slice(0, 5));
  const type = start === "%PDF-" ? "pdf" : start.startsWith("PK") ? "docx" : null;
  if (!type) throw new TrialError(415, "file_type");
  let raw: string;
  try {
    raw = type === "pdf" ? await readPdf(data) : readDocx(data);
  } catch (error) {
    if (error instanceof TrialError) throw error;
    console.error(error);
    throw new TrialError(422, "file_damaged");
  }
  const text = raw.split("\n").map((line) => line.trim()).filter(Boolean).join("\n");
  if (text.length < MIN_TEXT) throw new TrialError(422, "text_too_short");
  if (text.length > MAX_TEXT) throw new TrialError(422, "text_too_long");
  return { type, text };
}
