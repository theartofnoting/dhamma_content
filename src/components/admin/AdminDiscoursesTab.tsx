import {
  Edit3,
  FileAudio,
  FileText,
  Link2,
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
import {
  parseTranscript,
  type DiscourseRecord,
  type LanguageKey,
  type LoadedTranscripts,
} from "../../data/lectures";
import { fetchDiscourseTranscripts } from "../../services/catalogClient";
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
  buildDiscourseUrlSlug,
  buildLineageAssetPath,
  sanitizePathSegment,
  type ContentCollection,
} from "../../shared/catalog";
import {
  findLineageIdByName,
  findSayadawIdByName,
} from "../../shared/taxonomy";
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
import { TaxonomyPicker } from "./TaxonomyPicker";

interface AdminDiscoursesTabProps {
  collection?: ContentCollection;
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
  onHydrateTranscript: (discourseId: string, loaded: LoadedTranscripts) => void;
  onNotify: (kind: "success" | "error", message: string) => void;
}

interface DiscourseFormState {
  lineageId: string;
  sayadawId: string;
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
  lineageId: "",
  sayadawId: "",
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
  collection = "discourses",
  locale,
  session,
  archive,
  allDiscourses,
  transcriptCache,
  onPersistArchive,
  onRefreshCatalog,
  onHydrateTranscript,
  onNotify,
}: AdminDiscoursesTabProps) {
  const isPractice = collection === "practice";
  const singularLabel = isPractice ? "Practice Guide" : "Discourse";
  const pluralLabel = isPractice ? "Practice Guides" : "Discourses";
  const routePrefix = isPractice ? "practice" : "discourse";
  const activeMetaMap = isPractice
    ? (archive.practiceMeta ?? {})
    : archive.discourseMeta;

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
  const [isLoadingEditTranscripts, setIsLoadingEditTranscripts] =
    useState(false);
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
        d.urlSlug,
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

  // Live auto-extracted titles from loaded/edited .txt files so Admin always sees them!
  const autoExtractedTitles = useMemo(() => {
    const tr = editingDiscourse ? transcriptCache[editingDiscourse.id] : undefined;
    return {
      vi: parseTranscript(form.textViet).headerTitle || tr?.titles.viet || "",
      en: parseTranscript(form.textEng).headerTitle || tr?.titles.eng || "",
      my: parseTranscript(form.textBurm).headerTitle || tr?.titles.burm || "",
    };
  }, [editingDiscourse, form.textBurm, form.textEng, form.textViet, transcriptCache]);

  const previewUrlSlug = useMemo(
    () =>
      buildDiscourseUrlSlug({
        lineage: form.lineage || editingDiscourse?.lineage || "dhamma",
        number: form.number,
        slugTitle: form.slugTitle || editingDiscourse?.slugTitle || "",
        baseFilename: editingDiscourse?.baseFilename || form.slugTitle || "",
      }),
    [editingDiscourse, form.lineage, form.number, form.slugTitle]
  );

  const startCreate = () => {
    setEditingDiscourse(null);
    setIsLoadingEditTranscripts(false);
    const defaultLineage = archive.lineages[0];
    const defaultSayadaw = defaultLineage
      ? archive.sayadaws.find((s) => s.lineageId === defaultLineage.id)
      : archive.sayadaws[0];
    setForm({
      ...EMPTY_FORM,
      lineageId: defaultLineage?.id || "",
      sayadawId: defaultSayadaw?.id || "",
      lineage: defaultLineage?.name || lineageSuggestions[0] || "",
      sayadaw: defaultSayadaw?.name || "",
    });
    setInitialTexts({ viet: "", eng: "", burm: "" });
    setAudioUploads({});
    setActiveTranscriptTab("viet");
    setMode("create");
  };

  const startEdit = (discourse: DiscourseRecord) => {
    const tr = transcriptCache[discourse.id];
    const meta = activeMetaMap[discourse.id];
    const viet = getRawTextForLang(tr, "viet");
    const eng = getRawTextForLang(tr, "eng");
    const burm = getRawTextForLang(tr, "burm");
    const rawLineage = meta?.lineage ?? discourse.lineage;
    const rawSayadaw =
      (meta?.sayadaw ?? discourse.sayadaw) === UNKNOWN_SAYADAW_KEY
        ? ""
        : meta?.sayadaw ?? discourse.sayadaw;
    const resolvedLineageId =
      meta?.lineageId ||
      findLineageIdByName(archive.lineages, rawLineage) ||
      "";
    const resolvedSayadawId =
      meta?.sayadawId ||
      findSayadawIdByName(archive.sayadaws, rawSayadaw, resolvedLineageId) ||
      "";

    setEditingDiscourse(discourse);
    setForm({
      lineageId: resolvedLineageId,
      sayadawId: resolvedSayadawId,
      lineage: rawLineage,
      sayadaw: rawSayadaw,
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
      viet
        ? "viet"
        : eng
          ? "eng"
          : burm
            ? "burm"
            : discourse.textFiles.viet
              ? "viet"
              : discourse.textFiles.eng
                ? "eng"
                : "burm"
    );
    setMode("edit");

    // If any linked .txt file is missing from cache (e.g. opened right after login),
    // fetch live transcripts on-demand directly from GitHub API / local / raw fallback!
    const hasMissingLinkedText =
      (Boolean(discourse.textFiles.viet) && !viet) ||
      (Boolean(discourse.textFiles.eng) && !eng) ||
      (Boolean(discourse.textFiles.burm) && !burm);

    if (hasMissingLinkedText) {
      setIsLoadingEditTranscripts(true);
      const ghToken =
        session.authMode === "github" ? session.token : undefined;
      void fetchDiscourseTranscripts(discourse, session.repoTarget, ghToken, true)
        .then((loaded) => {
          onHydrateTranscript(discourse.id, loaded);
          const nextViet = loaded.raw.viet || viet;
          const nextEng = loaded.raw.eng || eng;
          const nextBurm = loaded.raw.burm || burm;
          setForm((prev) => ({
            ...prev,
            textViet: prev.textViet || nextViet,
            textEng: prev.textEng || nextEng,
            textBurm: prev.textBurm || nextBurm,
          }));
          setInitialTexts({ viet: nextViet, eng: nextEng, burm: nextBurm });
        })
        .finally(() => {
          setIsLoadingEditTranscripts(false);
        });
    } else {
      setIsLoadingEditTranscripts(false);
    }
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
    if (
      !cleanSlug &&
      !form.titleVi.trim() &&
      !form.titleEn.trim() &&
      !form.titleMy.trim()
    ) {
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
        fallback: isPractice ? "Practice_Guide" : "Discourse",
      }),
      cleanDate,
    ].filter(Boolean);
    const computedBaseFilename = stemParts.join("_");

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
                collection,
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
        collection,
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
        `Add at least one transcript or audio file to create a new ${singularLabel.toLowerCase()}.`
      );
      return;
    }

    setIsSaving(true);
    try {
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
              commitMessage: `${mode === "edit" ? "Update" : "Add"} ${singularLabel.toLowerCase()} asset: ${file.path}`,
            });
          }
        }
      }

      const safeLineage = sanitizePathSegment(cleanLineage, {
        allowSpaces: true,
        fallback: "General",
      });
      const safeSayadaw =
        cleanSayadaw === UNKNOWN_SAYADAW_KEY
          ? UNKNOWN_SAYADAW_KEY
          : sanitizePathSegment(cleanSayadaw, {
              allowSpaces: false,
              fallback: UNKNOWN_SAYADAW_KEY,
            });
      const idSuffix = `${safeLineage}::${safeSayadaw}::${
        cleanNumber ? cleanNumber.padStart(3, "0") : computedBaseFilename
      }`;

      const canonicalId =
        mode === "edit" && editingDiscourse
          ? editingDiscourse.id
          : isPractice
            ? `practice::${idSuffix}`
            : idSuffix;

      const customTitle: DiscourseMetadataOverride["title"] = {};
      if (form.titleVi.trim()) customTitle.vi = form.titleVi.trim();
      if (form.titleEn.trim()) customTitle.en = form.titleEn.trim();
      if (form.titleMy.trim()) customTitle.my = form.titleMy.trim();

      const resolvedLineageId =
        form.lineageId || findLineageIdByName(archive.lineages, cleanLineage);
      const resolvedSayadawId =
        form.sayadawId ||
        (cleanSayadaw !== UNKNOWN_SAYADAW_KEY
          ? findSayadawIdByName(archive.sayadaws, cleanSayadaw, resolvedLineageId)
          : undefined);

      const nextMeta: DiscourseMetadataOverride = {
        ...activeMetaMap[canonicalId],
        lineageId: resolvedLineageId || undefined,
        sayadawId: resolvedSayadawId || undefined,
        lineage: cleanLineage,
        sayadaw: cleanSayadaw,
        number: cleanNumber,
        slugTitle: effectiveSlug,
        dateRaw: cleanDate,
        keywords: cleanKeywords,
        title: Object.keys(customTitle).length > 0 ? customTitle : undefined,
      };

      const nextArchive: ArchiveStoreData = isPractice
        ? {
            ...archive,
            practiceMeta: {
              ...(archive.practiceMeta ?? {}),
              [canonicalId]: nextMeta,
            },
          }
        : {
            ...archive,
            discourseMeta: {
              ...archive.discourseMeta,
              [canonicalId]: nextMeta,
            },
          };

      await onPersistArchive(
        nextArchive,
        `${mode === "edit" ? "Update" : "Add"} ${singularLabel.toLowerCase()} metadata: ${effectiveSlug}`
      );
      await onRefreshCatalog();

      onNotify(
        "success",
        mode === "edit"
          ? `${singularLabel} details saved successfully.`
          : `New ${singularLabel.toLowerCase()} created and published.`
      );
      setMode("list");
      setEditingDiscourse(null);
      setAudioUploads({});
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error
          ? err.message
          : `Unable to save ${singularLabel.toLowerCase()}.`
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
              commitMessage: `Remove ${singularLabel.toLowerCase()} asset: ${filePath}`,
            });
          }
        }
      }

      const nextMeta = { ...activeMetaMap };
      delete nextMeta[confirmDeleteDiscourse.id];
      const nextArchive: ArchiveStoreData = isPractice
        ? { ...archive, practiceMeta: nextMeta }
        : { ...archive, discourseMeta: nextMeta };
      await onPersistArchive(
        nextArchive,
        `Remove ${singularLabel.toLowerCase()} metadata: ${confirmDeleteDiscourse.slugTitle}`
      );
      await onRefreshCatalog();

      onNotify(
        "success",
        `${singularLabel} and its associated files were removed.`
      );
      setConfirmDeleteDiscourse(null);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error
          ? err.message
          : `Failed to delete ${singularLabel.toLowerCase()}.`
      );
    } finally {
      setIsDeleting(false);
    }
  };

  if (mode === "create" || mode === "edit") {
    const editingDisplayTitle = editingDiscourse
      ? getDiscourseDisplayTitle(
          editingDiscourse,
          transcriptCache[editingDiscourse.id],
          locale
        ).primary
      : "";

    const linkedTextEntries = editingDiscourse
      ? (["viet", "eng", "burm"] as LanguageKey[])
          .filter((l) => Boolean(editingDiscourse.textFiles[l]))
          .map((l) => ({
            lang: l === "viet" ? "VI" : l === "eng" ? "EN" : "MY",
            path: editingDiscourse.textFiles[l]!.path,
          }))
      : [];

    return (
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
              {mode === "edit" ? `Edit ${singularLabel}` : `New ${singularLabel}`}
            </h2>
            {mode === "edit" && editingDisplayTitle && (
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                {editingDisplayTitle}
              </p>
            )}
            <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent)]">
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                #{routePrefix}/{previewUrlSlug}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMode("list");
              setEditingDiscourse(null);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Cancel</span>
          </button>
        </div>

        {/* Linked Source Files Diagnostic Strip */}
        {mode === "edit" && linkedTextEntries.length > 0 && (
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Linked Repository Text Files ({linkedTextEntries.length})
            </p>
            <ul className="mt-2 space-y-1 font-mono text-xs text-[var(--text-secondary)]">
              {linkedTextEntries.map((item) => (
                <li key={item.lang} className="truncate">
                  <span className="font-semibold text-[var(--accent)]">
                    [{item.lang}]
                  </span>{" "}
                  {item.path}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Core Metadata — ALL fields editable */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Identity &amp; Metadata
          </h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Every field below can be edited freely without breaking existing
            file links.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="disc-number"
                className="block text-xs font-medium text-[var(--text-secondary)]"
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
                placeholder="e.g. 3.001"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="disc-slug"
                className="block text-xs font-medium text-[var(--text-secondary)]"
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
                placeholder="e.g. Ovādakathā"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="disc-date"
                className="block text-xs font-medium text-[var(--text-secondary)]"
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
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <TaxonomyPicker
              idPrefix="disc"
              lineages={archive.lineages}
              sayadaws={archive.sayadaws}
              lineageId={form.lineageId}
              sayadawId={form.sayadawId}
              legacyLineageName={form.lineage}
              legacySayadawName={form.sayadaw}
              allowGeneralLineage={false}
              lineageRequired
              onChange={({ lineageId, lineageName, sayadawId, sayadawName }) =>
                setForm((p) => ({
                  ...p,
                  lineageId,
                  lineage: lineageName,
                  sayadawId,
                  sayadaw: sayadawName,
                }))
              }
            />

            <div>
              <label
                htmlFor="disc-keywords"
                className="block text-xs font-medium text-[var(--text-secondary)]"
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
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          {/* Optional localized display titles with live auto-detected preview from .txt */}
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
            <h4 className="text-xs font-semibold text-[var(--text-primary)]">
              Display Titles by Language (optional overrides)
            </h4>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Titles are automatically extracted from the first line of each
              linked .txt file. Leave blank to keep the auto-extracted title
              shown below.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="disc-title-vi"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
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
                  placeholder={
                    autoExtractedTitles.vi || "Vietnamese display title"
                  }
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                {autoExtractedTitles.vi && !form.titleVi.trim() && (
                  <p className="mt-1 text-[11px] leading-snug text-[var(--accent)]">
                    Auto from .txt: {autoExtractedTitles.vi}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="disc-title-en"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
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
                  placeholder={
                    autoExtractedTitles.en || "English display title"
                  }
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                {autoExtractedTitles.en && !form.titleEn.trim() && (
                  <p className="mt-1 text-[11px] leading-snug text-[var(--accent)]">
                    Auto from .txt: {autoExtractedTitles.en}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="disc-title-my"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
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
                  placeholder={
                    autoExtractedTitles.my || "Burmese display title"
                  }
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                {autoExtractedTitles.my && !form.titleMy.trim() && (
                  <p className="mt-1 text-[11px] leading-snug text-[var(--accent)]">
                    Auto from .txt: {autoExtractedTitles.my}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Transcripts Editor */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Transcripts (.txt)
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Only transcripts you modify are written to storage.
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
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
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                {activeTranscriptTab === "viet"
                  ? "Vietnamese transcript"
                  : activeTranscriptTab === "eng"
                    ? "English transcript"
                    : "Burmese transcript"}
                {editingDiscourse?.textFiles[activeTranscriptTab]?.filename && (
                  <span className="ml-2 font-mono text-[11px] text-[var(--text-muted)]">
                    ({editingDiscourse.textFiles[activeTranscriptTab]!.filename})
                  </span>
                )}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)]">
                <Upload
                  className="h-3.5 w-3.5 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>Load from .txt file</span>
                <input
                  type="file"
                  accept=".txt,text/plain"
                  onChange={(e) =>
                    void handleLoadTxtFile(activeTranscriptTab, e)
                  }
                  className="sr-only"
                />
              </label>
            </div>

            {isLoadingEditTranscripts && (
              <div className="mb-2 flex items-center gap-2 rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Loading linked .txt files from repository...</span>
              </div>
            )}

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
                  textEng:
                    activeTranscriptTab === "eng" ? value : prev.textEng,
                  textBurm:
                    activeTranscriptTab === "burm" ? value : prev.textBurm,
                }));
              }}
              placeholder="Paste or load transcript text here..."
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/50 p-3.5 font-mono text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-canvas)] focus:outline-none"
            />
          </div>
        </section>

        {/* Audio Uploads */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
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
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {item.label}
                  </p>
                  <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                    {pending
                      ? `New: ${pending.name}`
                      : existing
                        ? `Current: ${existing.filename}`
                        : "Not uploaded yet"}
                  </p>
                  <label className="mt-3 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)]">
                    <FileAudio
                      className="h-3.5 w-3.5 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      {existing || pending ? "Replace audio" : "Upload audio"}
                    </span>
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
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={() => {
              setMode("list");
              setEditingDiscourse(null);
            }}
            className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {mode === "edit" ? "Save Changes" : `Create ${singularLabel}`}
            </span>
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
            {pluralLabel} ({allDiscourses.length})
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {isPractice
              ? "Edit practice guide titles, numbers, dates, Sayadaw attribution, trilingual transcripts, and guided EN/VI/MY audio files in public/assets/practice/."
              : "Edit titles, numbers, dates, Sayadaw attribution, transcripts, and audio files."}
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New {singularLabel}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, number, Sayadaw, or keyword..."
            aria-label="Search discourses"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2 pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            aria-label="Filter by lineage"
            value={filterLineage}
            onChange={(e) => setFilterLineage(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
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
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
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
              className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Discourse list */}
      <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        {filteredDiscourses.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
            No {pluralLabel.toLowerCase()} match your current filter.
          </div>
        ) : (
          filteredDiscourses.map((discourse) => {
            const tr = transcriptCache[discourse.id];
            const { primary, secondary } = getDiscourseDisplayTitle(
              discourse,
              tr,
              locale
            );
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
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                    {discourse.number && (
                      <span className="font-mono font-semibold text-[var(--accent)]">
                        #{discourse.number}
                      </span>
                    )}
                    <span className="font-medium text-[var(--text-secondary)]">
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
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px]">
                      /{discourse.urlSlug}
                    </span>
                  </div>
                  <p className="mt-1 font-serif text-lg font-medium leading-snug text-[var(--text-primary)]">
                    {primary}
                  </p>
                  {secondary && secondary !== primary && (
                    <p className="mt-0.5 text-xs italic text-[var(--text-secondary)]">
                      {secondary}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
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
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDiscourse(discourse)}
                    aria-label={`Delete ${primary}`}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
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
