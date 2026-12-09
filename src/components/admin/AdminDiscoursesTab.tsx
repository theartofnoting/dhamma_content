import {
  Edit3,
  FileAudio,
  FileText,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import type { SiteLocale } from "../../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../../data/lectures";
import {
  commitFileToGitHub,
  deleteFileFromGitHub,
} from "../../services/githubAdmin";
import {
  deleteDiscourseFilesOnServer,
  saveDiscourseFilesToServer,
} from "../../services/serverAdmin";
import {
  UNKNOWN_SAYADAW_KEY,
  buildLineageAssetPath,
  sanitizePathSegment,
} from "../../shared/catalog";
import type {
  AdminSession,
  ArchiveStoreData,
  DiscourseMetadataOverride,
} from "../../types/archive";
import {
  fileToBase64,
  parseKeywordsInput,
  utf8ToBase64,
} from "../../utils/helpers";
import { getDiscourseDisplayTitle } from "../ArchiveView";

interface AdminDiscoursesTabProps {
  locale: SiteLocale;
  session: AdminSession;
  archive: ArchiveStoreData;
  allDiscourses: DiscourseRecord[];
  transcriptCache: Record<string, LoadedTranscripts>;
  onPersistArchive: (
    nextArchive: ArchiveStoreData,
    commitMessage: string
  ) => Promise<void>;
  onRefreshCatalog: () => Promise<void>;
  onNotify: (kind: "success" | "error", message: string) => void;
}

interface DiscourseFormState {
  lineage: string;
  sayadaw: string;
  number: string;
  slugTitle: string;
  titleVi: string;
  titleEn: string;
  titleMy: string;
  dateRaw: string;
  keywordsInput: string;
  textViet: string;
  textEng: string;
  textBurm: string;
}

const EMPTY_FORM: DiscourseFormState = {
  lineage: "",
  sayadaw: "",
  number: "",
  slugTitle: "",
  titleVi: "",
  titleEn: "",
  titleMy: "",
  dateRaw: "",
  keywordsInput: "",
  textViet: "",
  textEng: "",
  textBurm: "",
};

function getRawTextForLang(
  tr: LoadedTranscripts | undefined,
  lang: LanguageKey
): string {
  if (!tr) return "";
  return lang === "viet"
    ? tr.raw.viet || ""
    : lang === "eng"
      ? tr.raw.eng || ""
      : tr.raw.burm || "";
}

export function AdminDiscoursesTab({
  locale,
  session,
  archive,
  allDiscourses,
  transcriptCache,
  onPersistArchive,
  onRefreshCatalog,
  onNotify,
}: AdminDiscoursesTabProps) {
  const [search, setSearch] = useState("");
  const [filterLineage, setFilterLineage] = useState("all");
  const [filterSayadaw, setFilterSayadaw] = useState("all");

  const [mode, setMode] = useState<"list" | "create" | "edit">("list");
  const [editingDiscourse, setEditingDiscourse] =
    useState<DiscourseRecord | null>(null);
  const [form, setForm] = useState<DiscourseFormState>(EMPTY_FORM);
  const [initialTexts, setInitialTexts] = useState<{
    viet: string;
    eng: string;
    burm: string;
  }>({ viet: "", eng: "", burm: "" });
  const [audioUploads, setAudioUploads] = useState<
    Partial<Record<LanguageKey, File>>
  >({});
  const [activeTranscriptTab, setActiveTranscriptTab] =
    useState<LanguageKey>("viet");
  const [isSaving, setIsSaving] = useState(false);

  // Safe inline delete confirmation (never uses window.confirm)
  const [confirmDeleteDiscourse, setConfirmDeleteDiscourse] =
    useState<DiscourseRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const lineageSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const l of archive.lineages) {
      if (l.name.trim()) names.add(l.name.trim());
    }
    for (const d of allDiscourses) {
      if (d.lineage.trim()) names.add(d.lineage.trim());
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [allDiscourses, archive.lineages]);

  const sayadawSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const s of archive.sayadaws) {
      if (s.name.trim()) names.add(s.name.trim());
    }
    for (const d of allDiscourses) {
      if (d.sayadaw.trim() && d.sayadaw !== UNKNOWN_SAYADAW_KEY) {
        names.add(d.sayadaw.trim());
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [allDiscourses, archive.sayadaws]);

  const filteredDiscourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDiscourses.filter((d) => {
      if (filterLineage !== "all" && d.lineage !== filterLineage) return false;
      if (filterSayadaw !== "all" && d.sayadaw !== filterSayadaw) return false;
      if (!q) return true;
      const tr = transcriptCache[d.id];
      const { primary, secondary } = getDiscourseDisplayTitle(d, tr, locale);
      const haystack = [
        d.number,
        d.slugTitle,
        primary,
        secondary,
        d.lineage,
        d.sayadaw,
        d.dateRaw,
        ...d.keywords,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    allDiscourses,
    filterLineage,
    filterSayadaw,
    locale,
    search,
    transcriptCache,
  ]);

  const startCreate = () => {
    setEditingDiscourse(null);
    setForm({
      ...EMPTY_FORM,
      lineage: lineageSuggestions[0] || "",
      sayadaw: sayadawSuggestions[0] || "",
    });
    setInitialTexts({ viet: "", eng: "", burm: "" });
    setAudioUploads({});
    setActiveTranscriptTab("viet");
    setMode("create");
  };

  const startEdit = (discourse: DiscourseRecord) => {
    const tr = transcriptCache[discourse.id];
    const meta = archive.discourseMeta[discourse.id];
    const viet = getRawTextForLang(tr, "viet");
    const eng = getRawTextForLang(tr, "eng");
    const burm = getRawTextForLang(tr, "burm");

    setEditingDiscourse(discourse);
    setForm({
      lineage: meta?.lineage ?? discourse.lineage,
      sayadaw:
        (meta?.sayadaw ?? discourse.sayadaw) === UNKNOWN_SAYADAW_KEY
          ? ""
          : meta?.sayadaw ?? discourse.sayadaw,
      number: meta?.number ?? discourse.number,
      slugTitle: meta?.slugTitle ?? discourse.slugTitle,
      titleVi: meta?.title?.vi ?? discourse.customTitle?.vi ?? "",
      titleEn: meta?.title?.en ?? discourse.customTitle?.en ?? "",
      titleMy: meta?.title?.my ?? discourse.customTitle?.my ?? "",
      dateRaw: meta?.dateRaw ?? discourse.dateRaw,
      keywordsInput: (meta?.keywords ?? discourse.keywords).join(", "),
      textViet: viet,
      textEng: eng,
      textBurm: burm,
    });
    setInitialTexts({ viet, eng, burm });
    setAudioUploads({});
    setActiveTranscriptTab(
      viet ? "viet" : eng ? "eng" : burm ? "burm" : "viet"
    );
    setMode("edit");
  };

  const handleLoadTxtFile = async (
    lang: LanguageKey,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    setForm((prev) => ({
      ...prev,
      textViet: lang === "viet" ? text : prev.textViet,
      textEng: lang === "eng" ? text : prev.textEng,
      textBurm: lang === "burm" ? text : prev.textBurm,
    }));
  };

  const handleSelectAudio = (
    lang: LanguageKey,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      onNotify(
        "error",
        "Audio file exceeds the 12 MB upload limit. Please compress to .m4a or .mp3 first."
      );
      return;
    }
    setAudioUploads((prev) => ({ ...prev, [lang]: file }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();

    const cleanLineage = form.lineage.trim();
    const cleanSayadaw = form.sayadaw.trim() || UNKNOWN_SAYADAW_KEY;
    const cleanNumber = form.number.trim();
    const cleanSlug = form.slugTitle.trim();
    const cleanDate = form.dateRaw.trim();
    const cleanKeywords = parseKeywordsInput(form.keywordsInput);

    if (!cleanLineage) {
      onNotify("error", "Please enter a Lineage name.");
      return;
    }
    if (!cleanSlug && !form.titleVi.trim() && !form.titleEn.trim() && !form.titleMy.trim()) {
      onNotify(
        "error",
        "Please enter a short title / filename stem or at least one display title."
      );
      return;
    }
    if (cleanDate && !/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(cleanDate)) {
      onNotify(
        "error",
        "Date must use D.M.YYYY format (for example, 15.6.2025) or be left empty."
      );
      return;
    }

    const effectiveSlug =
      cleanSlug ||
      form.titleEn.trim() ||
      form.titleVi.trim() ||
      form.titleMy.trim();

    const stemParts = [
      cleanNumber ? cleanNumber.padStart(3, "0") : "",
      sanitizePathSegment(effectiveSlug, {
        allowSpaces: false,
        fallback: "Discourse",
      }),
      cleanDate,
    ].filter(Boolean);
    const computedBaseFilename = stemParts.join("_");

    // Determine which text & audio files actually need to be written
    const filesToWrite: Array<{
      path: string;
      text?: string;
      base64?: string;
    }> = [];

    const textInputs: Record<LanguageKey, string> = {
      viet: form.textViet,
      eng: form.textEng,
      burm: form.textBurm,
    };

    for (const lang of ["viet", "eng", "burm"] as LanguageKey[]) {
      const currentText = textInputs[lang];
      const hasChanged =
        mode === "create"
          ? currentText.trim().length > 0
          : currentText !== initialTexts[lang];

      if (hasChanged && currentText.trim().length > 0) {
        const targetPath =
          mode === "edit" && editingDiscourse?.textFiles[lang]?.path
            ? editingDiscourse.textFiles[lang]!.path
            : buildLineageAssetPath({
                lineageName: cleanLineage,
                sayadawName: cleanSayadaw,
                baseFilename: computedBaseFilename,
                lang,
                extension: "txt",
              });
        filesToWrite.push({ path: targetPath, text: currentText });
      }
    }

    for (const lang of ["viet", "eng", "burm"] as LanguageKey[]) {
      const audioFile = audioUploads[lang];
      if (!audioFile) continue;
      const extMatch = audioFile.name.toLowerCase().match(/\.([a-z0-9]+)$/);
      const ext = extMatch ? extMatch[1] : "m4a";
      const targetPath = buildLineageAssetPath({
        lineageName: cleanLineage,
        sayadawName: cleanSayadaw,
        baseFilename:
          mode === "edit" && editingDiscourse?.baseFilename
            ? editingDiscourse.baseFilename
            : computedBaseFilename,
        lang,
        extension: ext,
      });
      const base64 = await fileToBase64(audioFile);
      filesToWrite.push({ path: targetPath, base64 });
    }

    if (mode === "create" && filesToWrite.length === 0) {
      onNotify(
        "error",
        "Add at least one transcript or audio file to create a new discourse."
      );
      return;
    }

    setIsSaving(true);
    try {
      // 1) Write only new/changed asset files
      if (filesToWrite.length > 0) {
        if (session.authMode === "server") {
          await saveDiscourseFilesToServer(session.token, filesToWrite);
        } else if (session.authMode === "github") {
          for (const file of filesToWrite) {
            const base64Content =
              file.base64 ?? utf8ToBase64(file.text ?? "");
            await commitFileToGitHub({
              token: session.token,
              target: session.repoTarget,
              filePath: file.path,
              base64Content,
              commitMessage: `${mode === "edit" ? "Update" : "Add"} discourse asset: ${file.path}`,
            });
          }
        }
      }

      // 2) Persist editable metadata overrides to archive.json
      const canonicalId =
        mode === "edit" && editingDiscourse
          ? editingDiscourse.id
          : `${sanitizePathSegment(cleanLineage, { allowSpaces: true, fallback: "General" })}::${
              cleanSayadaw === UNKNOWN_SAYADAW_KEY
                ? UNKNOWN_SAYADAW_KEY
                : sanitizePathSegment(cleanSayadaw, {
                    allowSpaces: false,
                    fallback: UNKNOWN_SAYADAW_KEY,
                  })
            }::${cleanNumber ? cleanNumber.padStart(3, "0") : computedBaseFilename}`;

      const customTitle: DiscourseMetadataOverride["title"] = {};
      if (form.titleVi.trim()) customTitle.vi = form.titleVi.trim();
      if (form.titleEn.trim()) customTitle.en = form.titleEn.trim();
      if (form.titleMy.trim()) customTitle.my = form.titleMy.trim();

      const nextMeta: DiscourseMetadataOverride = {
        ...archive.discourseMeta[canonicalId],
        lineage: cleanLineage,
        sayadaw: cleanSayadaw,
        number: cleanNumber,
        slugTitle: effectiveSlug,
        dateRaw: cleanDate,
        keywords: cleanKeywords,
        title: Object.keys(customTitle).length > 0 ? customTitle : undefined,
      };

      const nextArchive: ArchiveStoreData = {
        ...archive,
        discourseMeta: {
          ...archive.discourseMeta,
          [canonicalId]: nextMeta,
        },
      };

      await onPersistArchive(
        nextArchive,
        `${mode === "edit" ? "Update" : "Add"} discourse metadata: ${effectiveSlug}`
      );
      await onRefreshCatalog();

      onNotify(
        "success",
        mode === "edit"
          ? "Discourse details saved successfully."
          : "New discourse created and published."
      );
      setMode("list");
      setEditingDiscourse(null);
      setAudioUploads({});
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Unable to save discourse."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteDiscourse) return;
    setIsDeleting(true);
    try {
      const assetPaths = [
        ...Object.values(confirmDeleteDiscourse.textFiles).map((f) => f?.path),
        ...Object.values(confirmDeleteDiscourse.audioFiles).map((f) => f?.path),
      ].filter((p): p is string => Boolean(p));

      if (assetPaths.length > 0) {
        if (session.authMode === "server") {
          await deleteDiscourseFilesOnServer(session.token, assetPaths);
        } else if (session.authMode === "github") {
          for (const filePath of assetPaths) {
            await deleteFileFromGitHub({
              token: session.token,
              target: session.repoTarget,
              filePath,
              commitMessage: `Remove discourse asset: ${filePath}`,
            });
          }
        }
      }

      const nextMeta = { ...archive.discourseMeta };
      delete nextMeta[confirmDeleteDiscourse.id];
      await onPersistArchive(
        { ...archive, discourseMeta: nextMeta },
        `Remove discourse metadata: ${confirmDeleteDiscourse.slugTitle}`
      );
      await onRefreshCatalog();

      onNotify("success", "Discourse and its associated files were removed.");
      setConfirmDeleteDiscourse(null);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to delete discourse."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  if (mode === "create" || mode === "edit") {
    const editingDisplayTitle =
      editingDiscourse
        ? getDiscourseDisplayTitle(
            editingDiscourse,
            transcriptCache[editingDiscourse.id],
            locale
          ).primary
        : "";

    return (
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
              {mode === "edit" ? "Edit Discourse" : "New Discourse"}
            </h2>
            {mode === "edit" && editingDisplayTitle && (
              <p className="mt-0.5 text-sm text-[#57534E]">
                {editingDisplayTitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setMode("list");
              setEditingDiscourse(null);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F4EFE6] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Cancel</span>
          </button>
        </div>

        {/* Core Metadata — ALL fields editable */}
        <section className="rounded-xl border border-[#E5DFD3] bg-white p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Identity &amp; Metadata
          </h3>
          <p className="mt-1 text-xs text-[#78716C]">
            Every field below can be edited freely at any time without breaking
            existing file links.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="disc-number"
                className="block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
              >
                Number (optional)
              </label>
              <input
                id="disc-number"
                type="text"
                value={form.number}
                onChange={(e) =>
                  setForm((p) => ({ ...p, number: e.target.value }))
                }
                placeholder="e.g. 001"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="disc-slug"
                className="block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
              >
                Short Title / Filename Stem
              </label>
              <input
                id="disc-slug"
                type="text"
                value={form.slugTitle}
                onChange={(e) =>
                  setForm((p) => ({ ...p, slugTitle: e.target.value }))
                }
                placeholder="e.g. Mindfulness Discourse"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="disc-date"
                className="block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
              >
                Date (D.M.YYYY)
              </label>
              <input
                id="disc-date"
                type="text"
                value={form.dateRaw}
                onChange={(e) =>
                  setForm((p) => ({ ...p, dateRaw: e.target.value }))
                }
                placeholder="D.M.YYYY"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="disc-lineage"
                className="block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
              >
                Lineage *
              </label>
              <input
                id="disc-lineage"
                type="text"
                list="admin-lineage-options"
                value={form.lineage}
                onChange={(e) =>
                  setForm((p) => ({ ...p, lineage: e.target.value }))
                }
                placeholder="Select or enter lineage"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
              />
              <datalist id="admin-lineage-options">
                {lineageSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="disc-sayadaw"
                className="block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
              >
                Sayadaw / Teacher
              </label>
              <input
                id="disc-sayadaw"
                type="text"
                list="admin-sayadaw-options"
                value={form.sayadaw}
                onChange={(e) =>
                  setForm((p) => ({ ...p, sayadaw: e.target.value }))
                }
                placeholder="Leave blank if unknown"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
              />
              <datalist id="admin-sayadaw-options">
                {sayadawSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="disc-keywords"
                className="block text-xs font-semibold uppercase tracking-wide text-[#57534E]"
              >
                Keywords / Topics
              </label>
              <input
                id="disc-keywords"
                type="text"
                value={form.keywordsInput}
                onChange={(e) =>
                  setForm((p) => ({ ...p, keywordsInput: e.target.value }))
                }
                placeholder="Comma-separated topics or Pāli terms"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>
          </div>

          {/* Optional localized display titles */}
          <div className="mt-5 border-t border-[#EFEAE0] pt-5">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
              Display Titles by Language (optional overrides)
            </h4>
            <p className="mt-1 text-xs text-[#78716C]">
              Leave blank to use the title inside each transcript file, or enter
              custom titles to display in the archive list and reader.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="disc-title-vi"
                  className="block text-xs font-medium text-[#57534E]"
                >
                  Tiếng Việt
                </label>
                <input
                  id="disc-title-vi"
                  type="text"
                  value={form.titleVi}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, titleVi: e.target.value }))
                  }
                  placeholder="Vietnamese display title"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="disc-title-en"
                  className="block text-xs font-medium text-[#57534E]"
                >
                  English
                </label>
                <input
                  id="disc-title-en"
                  type="text"
                  value={form.titleEn}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, titleEn: e.target.value }))
                  }
                  placeholder="English display title"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="disc-title-my"
                  className="block text-xs font-medium text-[#57534E]"
                >
                  မြန်မာ (Burmese)
                </label>
                <input
                  id="disc-title-my"
                  type="text"
                  value={form.titleMy}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, titleMy: e.target.value }))
                  }
                  placeholder="Burmese display title"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Transcripts Editor */}
        <section className="rounded-xl border border-[#E5DFD3] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Transcripts (.txt)
              </h3>
              <p className="mt-0.5 text-xs text-[#78716C]">
                Only transcripts you modify are written to storage.
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#F4EFE6] p-1">
              {(
                [
                  { id: "viet", label: "Tiếng Việt" },
                  { id: "eng", label: "English" },
                  { id: "burm", label: "မြန်မာ" },
                ] as { id: LanguageKey; label: string }[]
              ).map((tab) => {
                const hasText =
                  (tab.id === "viet"
                    ? form.textViet
                    : tab.id === "eng"
                      ? form.textEng
                      : form.textBurm
                  ).trim().length > 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTranscriptTab(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeTranscriptTab === tab.id
                        ? "bg-[#1E4D3B] text-white"
                        : "text-[#57534E] hover:text-[#1C1917]"
                    }`}
                  >
                    {tab.label} {hasText ? "· ✓" : ""}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="disc-transcript-area"
                className="text-xs font-medium text-[#57534E]"
              >
                {activeTranscriptTab === "viet"
                  ? "Vietnamese transcript"
                  : activeTranscriptTab === "eng"
                    ? "English transcript"
                    : "Burmese transcript"}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F4EFE6]">
                <Upload className="h-3.5 w-3.5 text-[#1E4D3B]" aria-hidden="true" />
                <span>Load from .txt file</span>
                <input
                  type="file"
                  accept=".txt,text/plain"
                  onChange={(e) => void handleLoadTxtFile(activeTranscriptTab, e)}
                  className="sr-only"
                />
              </label>
            </div>
            <textarea
              id="disc-transcript-area"
              rows={11}
              value={
                activeTranscriptTab === "viet"
                  ? form.textViet
                  : activeTranscriptTab === "eng"
                    ? form.textEng
                    : form.textBurm
              }
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  textViet:
                    activeTranscriptTab === "viet" ? value : prev.textViet,
                  textEng: activeTranscriptTab === "eng" ? value : prev.textEng,
                  textBurm:
                    activeTranscriptTab === "burm" ? value : prev.textBurm,
                }));
              }}
              placeholder="Paste or load transcript text here..."
              className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] p-3.5 font-mono text-sm leading-relaxed text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:bg-white focus:outline-none"
            />
          </div>
        </section>

        {/* Audio Uploads */}
        <section className="rounded-xl border border-[#E5DFD3] bg-white p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Audio Recordings (optional, max 12 MB each)
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {(
              [
                { id: "viet", label: "Vietnamese Audio" },
                { id: "eng", label: "English Audio" },
                { id: "burm", label: "Burmese Audio" },
              ] as { id: LanguageKey; label: string }[]
            ).map((item) => {
              const existing = editingDiscourse?.audioFiles[item.id];
              const pending = audioUploads[item.id];
              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] p-4"
                >
                  <p className="text-xs font-semibold text-[#1C1917]">
                    {item.label}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#78716C]">
                    {pending
                      ? `New: ${pending.name}`
                      : existing
                        ? `Current: ${existing.filename}`
                        : "Not uploaded yet"}
                  </p>
                  <label className="mt-3 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F4EFE6]">
                    <FileAudio
                      className="h-3.5 w-3.5 text-[#1E4D3B]"
                      aria-hidden="true"
                    />
                    <span>{existing || pending ? "Replace audio" : "Upload audio"}</span>
                    <input
                      type="file"
                      accept=".m4a,.mp3,.wav,.ogg,.opus,audio/*"
                      onChange={(e) => handleSelectAudio(item.id, e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </section>

        {/* Save Bar */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E5DFD3] pt-4">
          <button
            type="button"
            onClick={() => {
              setMode("list");
              setEditingDiscourse(null);
            }}
            className="min-h-[44px] rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F4EFE6]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1E4D3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#173D2E] disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{mode === "edit" ? "Save Changes" : "Create Discourse"}</span>
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
            Discourses ({allDiscourses.length})
          </h2>
          <p className="mt-0.5 text-sm text-[#57534E]">
            Edit titles, numbers, dates, Sayadaw attribution, transcripts, and
            audio files.
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#173D2E] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Discourse</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, number, Sayadaw, or keyword..."
            aria-label="Search discourses"
            className="min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white py-2 pl-10 pr-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            aria-label="Filter by lineage"
            value={filterLineage}
            onChange={(e) => setFilterLineage(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
          >
            <option value="all">All lineages</option>
            {lineageSuggestions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            aria-label="Filter by Sayadaw"
            value={filterSayadaw}
            onChange={(e) => setFilterSayadaw(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
          >
            <option value="all">All Sayadaws</option>
            {sayadawSuggestions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inline delete confirmation */}
      {confirmDeleteDiscourse && (
        <div
          role="alertdialog"
          aria-labelledby="delete-disc-title"
          className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-4 sm:p-5"
        >
          <p
            id="delete-disc-title"
            className="text-sm font-semibold text-[#991B1B]"
          >
            Delete{" "}
            {
              getDiscourseDisplayTitle(
                confirmDeleteDiscourse,
                transcriptCache[confirmDeleteDiscourse.id],
                locale
              ).primary
            }
            ?
          </p>
          <p className="mt-1 text-xs text-[#7F1D1D]">
            This removes its transcript and audio asset files from the archive.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {isDeleting && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Confirm Delete</span>
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setConfirmDeleteDiscourse(null)}
              className="min-h-[40px] rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F4EFE6]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Discourse list */}
      <div className="divide-y divide-[#EFEAE0] overflow-hidden rounded-xl border border-[#E5DFD3] bg-white">
        {filteredDiscourses.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#57534E]">
            No discourses match your current filter.
          </div>
        ) : (
          filteredDiscourses.map((discourse) => {
            const tr = transcriptCache[discourse.id];
            const { primary } = getDiscourseDisplayTitle(discourse, tr, locale);
            const textLangs = (["viet", "eng", "burm"] as LanguageKey[])
              .filter((l) => Boolean(discourse.textFiles[l]))
              .map((l) => (l === "viet" ? "VI" : l === "eng" ? "EN" : "MY"));
            const audioLangs = (["viet", "eng", "burm"] as LanguageKey[])
              .filter((l) => Boolean(discourse.audioFiles[l]))
              .map((l) => (l === "viet" ? "VI" : l === "eng" ? "EN" : "MY"));

            return (
              <div
                key={discourse.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C]">
                    {discourse.number && (
                      <span className="font-mono font-semibold text-[#1E4D3B]">
                        #{discourse.number}
                      </span>
                    )}
                    <span className="font-medium text-[#57534E]">
                      {discourse.lineage}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{discourse.sayadaw}</span>
                    {discourse.dateRaw && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{discourse.dateRaw}</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 font-serif text-lg font-semibold leading-snug text-[#1C1917]">
                    {primary}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#78716C]">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Text: {textLangs.length ? textLangs.join(", ") : "None"}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileAudio className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Audio:{" "}
                        {audioLangs.length ? audioLangs.join(", ") : "None"}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(discourse)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDiscourse(discourse)}
                    aria-label={`Delete ${primary}`}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#E5DFD3] bg-white px-3 py-2 text-xs font-medium text-[#78716C] transition-colors hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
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
