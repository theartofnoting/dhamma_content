import {
  ArrowDown,
  ArrowUp,
  Edit3,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { SiteLocale } from "../../data/i18n";
import type { DiscourseRecord, LoadedTranscripts } from "../../data/lectures";
import { commitFileToGitHub } from "../../services/githubAdmin";
import { saveDiscourseFilesToServer } from "../../services/serverAdmin";
import { sanitizePathSegment } from "../../shared/catalog";
import {
  resolveLineageLabel,
  resolveSayadawLabel,
} from "../../shared/taxonomy";
import type {
  AdminSession,
  ArchiveStoreData,
  VisualGuide,
  VisualGuideKind,
  VisualGuidePanel,
} from "../../types/archive";
import { createId, fileToBase64 } from "../../utils/helpers";
import {
  MAX_PDF_COMIC_PAGES,
  MAX_PDF_UPLOAD_BYTES,
  renderPdfFileToPanelFiles,
} from "../../utils/pdfToPanels";
import { getDiscourseDisplayTitle } from "../ArchiveView";
import { VisualImage } from "../VisualGuideLightbox";
import { TaxonomyPicker } from "./TaxonomyPicker";

interface AdminVisualGuidesSectionProps {
  locale: SiteLocale;
  session: AdminSession;
  archive: ArchiveStoreData;
  allDiscourses: DiscourseRecord[];
  allPracticeGuides: DiscourseRecord[];
  transcriptCache: Record<string, LoadedTranscripts>;
  onPersistArchive: (
    nextArchive: ArchiveStoreData,
    commitMessage: string
  ) => Promise<void>;
  onNotify: (kind: "success" | "error", message: string) => void;
}

interface EditablePanel {
  id: string;
  imageUrl: string;
  captionVi: string;
  captionEn: string;
  captionMy: string;
  pendingFile?: File;
  previewUrl?: string;
}

const SERVER_UPLOAD_BATCH_SIZE = 4;

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function cleanTitleFromFilename(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function AdminVisualGuidesSection({
  locale,
  session,
  archive,
  allDiscourses,
  allPracticeGuides,
  transcriptCache,
  onPersistArchive,
  onNotify,
}: AdminVisualGuidesSectionProps) {
  const visualGuides = archive.visualGuides ?? [];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState<string>("");
  const [confirmDelete, setConfirmDelete] = useState<VisualGuide | null>(null);

  // PDF comic importer state
  const [pdfProgress, setPdfProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [pendingPdfFile, setPendingPdfFile] = useState<File | null>(null);
  const [keepOriginalPdf, setKeepOriginalPdf] = useState(true);

  const activePreviewUrlsRef = useRef<string[]>([]);

  const revokeAllPreviewUrls = () => {
    for (const url of activePreviewUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    activePreviewUrlsRef.current = [];
  };

  useEffect(() => {
    return () => {
      revokeAllPreviewUrls();
    };
  }, []);

  const [form, setForm] = useState<{
    kind: VisualGuideKind;
    lineageId: string;
    sayadawId: string;
    linkedRecordId: string;
    pdfUrl: string;
    titleVi: string;
    titleEn: string;
    titleMy: string;
    summaryVi: string;
    summaryEn: string;
    summaryMy: string;
    panels: EditablePanel[];
  }>({
    kind: "infographic",
    lineageId: "",
    sayadawId: "",
    linkedRecordId: "",
    pdfUrl: "",
    titleVi: "",
    titleEn: "",
    titleMy: "",
    summaryVi: "",
    summaryEn: "",
    summaryMy: "",
    panels: [],
  });

  const resetFormMedia = () => {
    revokeAllPreviewUrls();
    setPendingPdfFile(null);
    setKeepOriginalPdf(true);
    setPdfProgress(null);
    setSaveProgress("");
  };

  const openNew = () => {
    resetFormMedia();
    setEditingId("new");
    setForm({
      kind: "infographic",
      lineageId: "",
      sayadawId: "",
      linkedRecordId: "",
      pdfUrl: "",
      titleVi: "",
      titleEn: "",
      titleMy: "",
      summaryVi: "",
      summaryEn: "",
      summaryMy: "",
      panels: [
        {
          id: createId("panel"),
          imageUrl: "",
          captionVi: "",
          captionEn: "",
          captionMy: "",
        },
      ],
    });
  };

  const openEdit = (guide: VisualGuide) => {
    resetFormMedia();
    setEditingId(guide.id);
    setForm({
      kind: guide.kind,
      lineageId: guide.lineageId || "",
      sayadawId: guide.sayadawId || "",
      linkedRecordId: guide.linkedRecordId || "",
      pdfUrl: guide.pdfUrl || "",
      titleVi: guide.title.vi || "",
      titleEn: guide.title.en || "",
      titleMy: guide.title.my || "",
      summaryVi: guide.summary?.vi || "",
      summaryEn: guide.summary?.en || "",
      summaryMy: guide.summary?.my || "",
      panels: guide.panels.map((p) => ({
        id: p.id,
        imageUrl: p.imageUrl,
        captionVi: p.caption?.vi || "",
        captionEn: p.caption?.en || "",
        captionMy: p.caption?.my || "",
      })),
    });
  };

  const closeForm = () => {
    resetFormMedia();
    setEditingId(null);
  };

  const addPanel = () => {
    setForm((prev) => ({
      ...prev,
      panels: [
        ...prev.panels,
        {
          id: createId("panel"),
          imageUrl: "",
          captionVi: "",
          captionEn: "",
          captionMy: "",
        },
      ],
    }));
  };

  const removePanel = (panelId: string) => {
    setForm((prev) => ({
      ...prev,
      panels: prev.panels.filter((p) => p.id !== panelId),
    }));
  };

  const movePanel = (index: number, delta: -1 | 1) => {
    setForm((prev) => {
      const nextIdx = index + delta;
      if (nextIdx < 0 || nextIdx >= prev.panels.length) return prev;
      const copy = [...prev.panels];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return { ...prev, panels: copy };
    });
  };

  const handlePanelFileSelect = (
    panelId: string,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      onNotify("error", "Image exceeds the 10 MB upload limit.");
      return;
    }
    const ext = file.name.toLowerCase().match(/\.(png|jpg|jpeg|webp)$/)?.[0];
    if (!ext) {
      onNotify("error", "Only .png, .jpg, .jpeg, and .webp images are allowed.");
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    activePreviewUrlsRef.current.push(previewUrl);
    setForm((prev) => ({
      ...prev,
      panels: prev.panels.map((p) =>
        p.id === panelId ? { ...p, pendingFile: file, previewUrl } : p
      ),
    }));
  };

  const handlePdfComicImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      onNotify("error", "Please select a valid .pdf file.");
      return;
    }

    setPdfProgress({ current: 1, total: 1 });
    try {
      const result = await renderPdfFileToPanelFiles(file, {
        maxPages: MAX_PDF_COMIC_PAGES,
        maxWidthPx: 1400,
        quality: 0.86,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });

      if (result.pageFiles.length === 0) {
        onNotify("error", "No pages were found in this PDF.");
        return;
      }

      revokeAllPreviewUrls();
      const newPanels: EditablePanel[] = result.pageFiles.map((pageFile) => {
        const previewUrl = URL.createObjectURL(pageFile);
        activePreviewUrlsRef.current.push(previewUrl);
        return {
          id: createId("panel"),
          imageUrl: "",
          captionVi: "",
          captionEn: "",
          captionMy: "",
          pendingFile: pageFile,
          previewUrl,
        };
      });

      const suggestedTitle = cleanTitleFromFilename(file.name);
      const canKeepPdf = file.size <= MAX_PDF_UPLOAD_BYTES;
      setPendingPdfFile(file);
      setKeepOriginalPdf(canKeepPdf);

      setForm((prev) => {
        const hasAnyTitle = Boolean(
          prev.titleVi.trim() || prev.titleEn.trim() || prev.titleMy.trim()
        );
        return {
          ...prev,
          kind: newPanels.length > 1 ? "comic" : prev.kind,
          titleVi: hasAnyTitle ? prev.titleVi : suggestedTitle,
          panels: newPanels,
        };
      });

      if (result.truncated) {
        onNotify(
          "success",
          `Converted first ${MAX_PDF_COMIC_PAGES} of ${result.totalPages} PDF pages into comic panels.`
        );
      } else if (!canKeepPdf) {
        onNotify(
          "success",
          `Converted ${result.pageFiles.length} PDF pages into lightweight panels (original PDF is ${formatMb(file.size)}, over the 15 MB PDF attachment limit).`
        );
      } else {
        onNotify(
          "success",
          `Converted ${result.pageFiles.length} PDF page${result.pageFiles.length === 1 ? "" : "s"} into crisp swipeable panels.`
        );
      }
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error
          ? `Could not convert PDF: ${err.message}`
          : "Could not convert PDF file."
      );
    } finally {
      setPdfProgress(null);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const primaryTitle =
      form.titleVi.trim() || form.titleEn.trim() || form.titleMy.trim();
    if (!primaryTitle) {
      onNotify("error", "Please enter a title in at least one language.");
      return;
    }

    const validPanels = form.panels.filter(
      (p) => Boolean(p.pendingFile) || Boolean(p.imageUrl.trim())
    );
    if (validPanels.length === 0) {
      onNotify("error", "Please add at least one image panel or import a PDF.");
      return;
    }

    setIsSaving(true);
    setSaveProgress("Preparing assets...");
    try {
      const existing = visualGuides.find((g) => g.id === editingId);
      const guideId = existing ? existing.id : createId("visual");
      const asciiSlug = primaryTitle
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[đĐ]/g, "d")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 48);
      const slugBase = sanitizePathSegment(asciiSlug || "visual_guide", {
        allowSpaces: false,
        fallback: "visual_guide",
      });

      const filesToUpload: Array<{ path: string; base64: string }> = [];
      const finalPanels: VisualGuidePanel[] = [];

      for (let idx = 0; idx < validPanels.length; idx++) {
        const panel = validPanels[idx];
        let imageUrl = panel.imageUrl.trim();

        if (panel.pendingFile) {
          const ext =
            panel.pendingFile.name
              .toLowerCase()
              .match(/\.(png|jpg|jpeg|webp)$/)?.[0] || ".webp";
          const filename = `${slugBase}_${guideId.slice(-6)}_p${String(
            idx + 1
          ).padStart(2, "0")}${ext}`;
          const repoPath = `public/assets/practice/visuals/${filename}`;
          const base64 = await fileToBase64(panel.pendingFile);
          filesToUpload.push({ path: repoPath, base64 });
          imageUrl = `/assets/practice/visuals/${filename}`;
        }

        const caption: VisualGuidePanel["caption"] = {};
        if (panel.captionVi.trim()) caption.vi = panel.captionVi.trim();
        if (panel.captionEn.trim()) caption.en = panel.captionEn.trim();
        if (panel.captionMy.trim()) caption.my = panel.captionMy.trim();

        finalPanels.push({
          id: panel.id,
          imageUrl,
          ...(Object.keys(caption).length > 0 ? { caption } : {}),
        });
      }

      let finalPdfUrl = form.pdfUrl.trim();
      if (
        pendingPdfFile &&
        keepOriginalPdf &&
        pendingPdfFile.size <= MAX_PDF_UPLOAD_BYTES
      ) {
        const pdfFilename = `${slugBase}_${guideId.slice(-6)}.pdf`;
        const pdfRepoPath = `public/assets/practice/visuals/${pdfFilename}`;
        const pdfBase64 = await fileToBase64(pendingPdfFile);
        filesToUpload.push({ path: pdfRepoPath, base64: pdfBase64 });
        finalPdfUrl = `/assets/practice/visuals/${pdfFilename}`;
      }

      if (filesToUpload.length > 0) {
        if (session.authMode === "server") {
          for (
            let offset = 0;
            offset < filesToUpload.length;
            offset += SERVER_UPLOAD_BATCH_SIZE
          ) {
            const batch = filesToUpload.slice(
              offset,
              offset + SERVER_UPLOAD_BATCH_SIZE
            );
            setSaveProgress(
              `Uploading ${Math.min(offset + batch.length, filesToUpload.length)} / ${filesToUpload.length} files...`
            );
            await saveDiscourseFilesToServer(session.token, batch);
          }
        } else if (session.authMode === "github") {
          for (let i = 0; i < filesToUpload.length; i++) {
            const f = filesToUpload[i];
            setSaveProgress(
              `Uploading ${i + 1} / ${filesToUpload.length} to GitHub...`
            );
            await commitFileToGitHub({
              token: session.token,
              target: session.repoTarget,
              filePath: f.path,
              base64Content: f.base64,
              commitMessage: `Upload visual guide asset: ${f.path}`,
            });
          }
        }
      }

      setSaveProgress("Saving archive metadata...");
      const summary: VisualGuide["summary"] = {};
      if (form.summaryVi.trim()) summary.vi = form.summaryVi.trim();
      if (form.summaryEn.trim()) summary.en = form.summaryEn.trim();
      if (form.summaryMy.trim()) summary.my = form.summaryMy.trim();

      const nextGuide: VisualGuide = {
        id: guideId,
        kind: form.kind,
        title: {
          vi: form.titleVi.trim() || undefined,
          en: form.titleEn.trim() || undefined,
          my: form.titleMy.trim() || undefined,
        },
        ...(Object.keys(summary).length > 0 ? { summary } : {}),
        ...(form.lineageId ? { lineageId: form.lineageId } : {}),
        ...(form.sayadawId ? { sayadawId: form.sayadawId } : {}),
        ...(form.linkedRecordId ? { linkedRecordId: form.linkedRecordId } : {}),
        ...(finalPdfUrl ? { pdfUrl: finalPdfUrl } : {}),
        panels: finalPanels,
      };

      const nextVisualGuides = existing
        ? visualGuides.map((g) => (g.id === existing.id ? nextGuide : g))
        : [...visualGuides, nextGuide];

      await onPersistArchive(
        { ...archive, visualGuides: nextVisualGuides },
        `${existing ? "Update" : "Add"} visual guide: ${primaryTitle}`
      );
      closeForm();
      onNotify("success", `Visual guide "${primaryTitle}" saved.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to save visual guide."
      );
    } finally {
      setIsSaving(false);
      setSaveProgress("");
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setIsSaving(true);
    try {
      const nextVisualGuides = visualGuides.filter(
        (g) => g.id !== confirmDelete.id
      );
      await onPersistArchive(
        { ...archive, visualGuides: nextVisualGuides },
        `Remove visual guide: ${confirmDelete.title.vi || confirmDelete.title.en || confirmDelete.id}`
      );
      setConfirmDelete(null);
      onNotify("success", "Visual guide removed.");
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to remove visual guide."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 border-t border-[var(--border-subtle)] pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
            Infographics &amp; Short Comics ({visualGuides.length})
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Upload visual meditation summaries, image panels, or a multi-page
            PDF comic (automatically split into fast swipeable pages).
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Visual Guide</span>
        </button>
      </div>

      {editingId && (
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-xl border border-[var(--accent)]/30 bg-white p-5 sm:p-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              {editingId === "new"
                ? "New Infographic or Short Comic"
                : "Edit Visual Guide"}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close visual guide form"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="visual-kind"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Format
              </label>
              <select
                id="visual-kind"
                value={form.kind}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    kind: e.target.value as VisualGuideKind,
                  }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="infographic">Infographic (Single / Poster)</option>
                <option value="comic">Short Comic (Swipeable Panels)</option>
              </select>
            </div>

            <TaxonomyPicker
              idPrefix="visual"
              lineages={archive.lineages}
              sayadaws={archive.sayadaws}
              lineageId={form.lineageId}
              sayadawId={form.sayadawId}
              onChange={({ lineageId, sayadawId }) =>
                setForm((p) => ({ ...p, lineageId, sayadawId }))
              }
            />

            <div>
              <label
                htmlFor="visual-linked-record"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Attach to Reader (Optional)
              </label>
              <select
                id="visual-linked-record"
                value={form.linkedRecordId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, linkedRecordId: e.target.value }))
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">Standalone in Visual Gallery</option>
                {allPracticeGuides.length > 0 && (
                  <optgroup label="Practice Guides">
                    {allPracticeGuides.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.number ? `${g.number} · ` : ""}
                        {
                          getDiscourseDisplayTitle(
                            g,
                            transcriptCache[g.id],
                            locale
                          ).primary
                        }
                      </option>
                    ))}
                  </optgroup>
                )}
                {allDiscourses.length > 0 && (
                  <optgroup label="Discourses">
                    {allDiscourses.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.number ? `${d.number} · ` : ""}
                        {
                          getDiscourseDisplayTitle(
                            d,
                            transcriptCache[d.id],
                            locale
                          ).primary
                        }
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="visual-title-vi"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Title (Tiếng Việt)
              </label>
              <input
                id="visual-title-vi"
                type="text"
                value={form.titleVi}
                onChange={(e) =>
                  setForm((p) => ({ ...p, titleVi: e.target.value }))
                }
                placeholder="VD: Tóm tắt Thực hành Minh Sát"
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              <input
                type="text"
                value={form.summaryVi}
                onChange={(e) =>
                  setForm((p) => ({ ...p, summaryVi: e.target.value }))
                }
                placeholder="Mô tả ngắn (tùy chọn)"
                className="mt-2 min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="visual-title-en"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Title (English)
              </label>
              <input
                id="visual-title-en"
                type="text"
                value={form.titleEn}
                onChange={(e) =>
                  setForm((p) => ({ ...p, titleEn: e.target.value }))
                }
                placeholder="e.g. Practical Vipassana Guide"
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              <input
                type="text"
                value={form.summaryEn}
                onChange={(e) =>
                  setForm((p) => ({ ...p, summaryEn: e.target.value }))
                }
                placeholder="Short summary (optional)"
                className="mt-2 min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="visual-title-my"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Title (မြန်မာ)
              </label>
              <input
                id="visual-title-my"
                type="text"
                value={form.titleMy}
                onChange={(e) =>
                  setForm((p) => ({ ...p, titleMy: e.target.value }))
                }
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              <input
                type="text"
                value={form.summaryMy}
                onChange={(e) =>
                  setForm((p) => ({ ...p, summaryMy: e.target.value }))
                }
                placeholder="အကျဉ်းချုပ် (ရွေးချယ်နိုင်)"
                className="mt-2 min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          {/* One-Click PDF Comic Importer */}
          <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/35 p-4 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import PDF Comic (.pdf → Swipeable Pages + PDF Download)</span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Upload a single PDF file to automatically split pages (up to{" "}
                  {MAX_PDF_COMIC_PAGES} pages) into fast WebP comic panels.
                </p>
              </div>

              <label
                className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--accent)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap ${
                  pdfProgress || isSaving
                    ? "pointer-events-none opacity-60"
                    : "cursor-pointer"
                }`}
              >
                {pdfProgress ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {pdfProgress
                    ? `Converting ${pdfProgress.current}/${pdfProgress.total}...`
                    : "Import PDF Comic"}
                </span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  disabled={Boolean(pdfProgress) || isSaving}
                  onChange={(e) => void handlePdfComicImport(e)}
                  className="hidden"
                />
              </label>
            </div>

            {pdfProgress && (
              <div className="space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
                    style={{
                      width: `${Math.round(
                        (pdfProgress.current / Math.max(pdfProgress.total, 1)) *
                          100
                      )}%`,
                    }}
                  />
                </div>
                <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                  Rendering page {pdfProgress.current} of {pdfProgress.total} to WebP...
                </p>
              </div>
            )}

            {pendingPdfFile && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs">
                <label className="inline-flex items-center gap-2 text-[var(--text-primary)] select-none">
                  <input
                    type="checkbox"
                    checked={
                      keepOriginalPdf &&
                      pendingPdfFile.size <= MAX_PDF_UPLOAD_BYTES
                    }
                    disabled={pendingPdfFile.size > MAX_PDF_UPLOAD_BYTES}
                    onChange={(e) => setKeepOriginalPdf(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>
                    Keep original PDF for readers to download (
                    <strong>{pendingPdfFile.name}</strong> ·{" "}
                    {formatMb(pendingPdfFile.size)})
                    {pendingPdfFile.size > MAX_PDF_UPLOAD_BYTES &&
                      " — exceeds 15 MB limit"}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setPendingPdfFile(null)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[#DC2626]"
                >
                  Clear PDF
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="visual-pdf-url"
                className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap"
              >
                PDF Download Link (optional):
              </label>
              <input
                id="visual-pdf-url"
                type="text"
                value={form.pdfUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, pdfUrl: e.target.value }))
                }
                placeholder="/assets/practice/visuals/...pdf or https://..."
                className="min-h-[36px] min-w-[220px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          {/* Panels / Pages Manager */}
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Image Panels ({form.panels.length})
              </p>
              <button
                type="button"
                onClick={addPanel}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Panel</span>
              </button>
            </div>

            <div className="space-y-3">
              {form.panels.map((panel, idx) => {
                const rawPreview = panel.previewUrl || panel.imageUrl;

                return (
                  <div
                    key={panel.id}
                    className="flex flex-col gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 p-4 sm:flex-row sm:items-start"
                  >
                    <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-white flex items-center justify-center">
                      {rawPreview ? (
                        <VisualImage
                          rawUrl={rawPreview}
                          alt={`Panel ${idx + 1}`}
                          repoTarget={session.repoTarget}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <ImageIcon
                          className="h-5 w-5 text-[var(--text-muted)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                          Panel {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePanel(idx, -1)}
                            aria-label="Move panel up"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === form.panels.length - 1}
                            onClick={() => movePanel(idx, 1)}
                            aria-label="Move panel down"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          {form.panels.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removePanel(panel.id)}
                              aria-label="Remove panel"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-white text-[var(--text-muted)] hover:text-[#DC2626]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]">
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {panel.pendingFile
                              ? panel.pendingFile.name
                              : "Upload PNG / JPG / WEBP"}
                          </span>
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                            onChange={(e) => handlePanelFileSelect(panel.id, e)}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          value={panel.imageUrl}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              panels: prev.panels.map((p) =>
                                p.id === panel.id
                                  ? { ...p, imageUrl: e.target.value }
                                  : p
                              ),
                            }))
                          }
                          placeholder="or paste /assets/practice/visuals/... or https://..."
                          className="min-h-[38px] min-w-[220px] flex-1 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          value={panel.captionVi}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              panels: prev.panels.map((p) =>
                                p.id === panel.id
                                  ? { ...p, captionVi: e.target.value }
                                  : p
                              ),
                            }))
                          }
                          placeholder="Chú thích khung (VI, tùy chọn)"
                          className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={panel.captionEn}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              panels: prev.panels.map((p) =>
                                p.id === panel.id
                                  ? { ...p, captionEn: e.target.value }
                                  : p
                              ),
                            }))
                          }
                          placeholder="Panel caption (EN, optional)"
                          className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={panel.captionMy}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              panels: prev.panels.map((p) =>
                                p.id === panel.id
                                  ? { ...p, captionMy: e.target.value }
                                  : p
                              ),
                            }))
                          }
                          placeholder="ပုံစာ (MY, optional)"
                          className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            {saveProgress && (
              <span className="mr-auto text-xs text-[var(--text-secondary)]">
                {saveProgress}
              </span>
            )}
            <button
              type="button"
              onClick={closeForm}
              className="min-h-[42px] rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || Boolean(pdfProgress)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Visual Guide</span>
            </button>
          </div>
        </form>
      )}

      {confirmDelete && (
        <div
          role="alertdialog"
          className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-4"
        >
          <p className="text-sm font-semibold text-[#991B1B]">
            Remove visual guide &quot;
            {confirmDelete.title.vi ||
              confirmDelete.title.en ||
              confirmDelete.title.my ||
              "Untitled"}
            &quot;?
          </p>
          <div className="mt-3 flex items-center gap-2.5">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleDelete()}
              className="min-h-[38px] rounded-lg bg-[#DC2626] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="min-h-[38px] rounded-lg border border-[var(--border-strong)] bg-white px-4 py-1.5 text-xs font-medium text-[var(--text-primary)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
        {visualGuides.length === 0 ? (
          <p className="p-6 text-sm text-[var(--text-secondary)]">
            No infographics or short comics added yet. Click &quot;Add Visual
            Guide&quot; to upload images or import a PDF comic.
          </p>
        ) : (
          visualGuides.map((guide) => {
            const coverRaw = guide.panels[0]?.imageUrl || "";
            const linName = resolveLineageLabel(
              archive.lineages,
              guide.lineageId
            );
            const sayName = resolveSayadawLabel(
              archive.sayadaws,
              guide.sayadawId
            );
            return (
              <div
                key={guide.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    <VisualImage
                      rawUrl={coverRaw}
                      alt={guide.title.vi || guide.title.en || "Visual"}
                      repoTarget={session.repoTarget}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--accent)]">
                        {guide.kind === "comic"
                          ? `Short Comic · ${guide.panels.length} panels`
                          : "Infographic"}
                      </span>
                      {guide.pdfUrl && " · PDF"}
                      {linName && ` · ${linName}`}
                      {sayName && ` · ${sayName}`}
                    </p>
                    <p className="mt-0.5 truncate font-serif text-lg font-semibold text-[var(--text-primary)]">
                      {guide.title.vi ||
                        guide.title.en ||
                        guide.title.my ||
                        "Untitled"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(guide)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(guide)}
                    aria-label="Delete visual guide"
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
