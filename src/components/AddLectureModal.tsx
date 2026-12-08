import { useState, type ChangeEvent, type FormEvent } from "react";
import { Upload, X } from "lucide-react";
import type { LanguageTrack, LoadedLecture } from "../data/lectures";

interface AddLectureModalProps {
  nextNumber: string;
  onClose: () => void;
  onAddLecture: (lecture: LoadedLecture) => void;
}

export function AddLectureModal({
  nextNumber,
  onClose,
  onAddLecture,
}: AddLectureModalProps) {
  const [baseFilename, setBaseFilename] = useState(
    `${nextNumber}_Ovada_Katha_Custom`
  );
  const [titleEng, setTitleEng] = useState("");
  const [titleViet, setTitleViet] = useState("");
  const [burmText, setBurmText] = useState("");
  const [engText, setEngText] = useState("");
  const [vietText, setVietText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    lang: LanguageTrack
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const cleanedBase = file.name
      .replace(/\.txt$/i, "")
      .replace(/_(burm|eng|viet)(_[a-f0-9]+)?$/i, "");
    if (cleanedBase) {
      setBaseFilename(cleanedBase);
    }
    if (lang === "burm") {
      setBurmText(text.trim());
    } else if (lang === "eng") {
      setEngText(text.trim());
    } else {
      setVietText(text.trim());
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!engText.trim() && !vietText.trim() && !burmText.trim()) {
      setError("Please provide at least one transcript file or text section.");
      return;
    }

    const id = `custom-${Date.now()}`;
    const today = new Date().toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    onAddLecture({
      id,
      number: nextNumber,
      baseFilename: baseFilename.trim() || `${nextNumber}_Ovada_Katha`,
      dateDisplay: today,
      dateDisplayViet: today,
      titleBurm: `(${nextNumber}) ဩဝါဒကထာ`,
      titleEng: titleEng.trim() || `Discourse ${nextNumber}`,
      titleViet: titleViet.trim() || `Pháp thoại số ${nextNumber}`,
      summaryEng:
        (engText.trim() || vietText.trim()).slice(0, 150) + "...",
      summaryViet:
        (vietText.trim() || engText.trim()).slice(0, 150) + "...",
      keyTerms: ["Ovāda Kathā"],
      burmText: burmText.trim(),
      engText: engText.trim(),
      vietText: vietText.trim(),
      hostedAudio: {},
      isCustom: true,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-[#E4E0D8] bg-[#F8F7F4] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E0D8] pb-4">
          <div>
            <h2
              id="import-modal-title"
              className="font-serif text-2xl font-semibold text-[#1C1917]"
            >
              Import Trilingual Discourse (STT)
            </h2>
            <p className="mt-1 text-xs text-[#78716C]">
              Upload or paste split `_burm.txt`, `_eng.txt`, and `_viet.txt`
              transcripts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#78716C] hover:bg-[#EFECE6] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="import-base"
                className="block text-xs font-medium text-[#57534E]"
              >
                Original Filename Base
              </label>
              <input
                id="import-base"
                type="text"
                value={baseFilename}
                onChange={(e) => setBaseFilename(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E4E0D8] bg-white px-3 py-2 font-mono text-xs text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="import-title-en"
                className="block text-xs font-medium text-[#57534E]"
              >
                English Title
              </label>
              <input
                id="import-title-en"
                type="text"
                value={titleEng}
                onChange={(e) => setTitleEng(e.target.value)}
                placeholder="e.g. Cultivating Mindfulness"
                className="mt-1.5 w-full rounded-lg border border-[#E4E0D8] bg-white px-3 py-2 text-xs text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="import-title-vi"
                className="block text-xs font-medium text-[#57534E]"
              >
                Vietnamese Title
              </label>
              <input
                id="import-title-vi"
                type="text"
                value={titleViet}
                onChange={(e) => setTitleViet(e.target.value)}
                placeholder="e.g. Nuôi Dưỡng Chánh Niệm"
                className="mt-1.5 w-full rounded-lg border border-[#E4E0D8] bg-white px-3 py-2 text-xs text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {(
              [
                {
                  lang: "burm" as const,
                  value: burmText,
                  setValue: setBurmText,
                  placeholder: "Paste Burmese (_burm.txt)...",
                },
                {
                  lang: "eng" as const,
                  value: engText,
                  setValue: setEngText,
                  placeholder: "Paste English (_eng.txt)...",
                },
                {
                  lang: "viet" as const,
                  value: vietText,
                  setValue: setVietText,
                  placeholder: "Paste Vietnamese (_viet.txt)...",
                },
              ] as const
            ).map((field) => (
              <div key={field.lang}>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`import-${field.lang}`}
                    className="truncate font-mono text-[11px] font-medium text-[#1C1917]"
                  >
                    _{field.lang}.txt
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#1E4D3B] hover:underline whitespace-nowrap">
                    <Upload className="h-3 w-3" aria-hidden="true" />
                    <span>Load .txt</span>
                    <input
                      type="file"
                      accept=".txt,text/plain"
                      className="sr-only"
                      onChange={(e) => handleFileUpload(e, field.lang)}
                    />
                  </label>
                </div>
                <textarea
                  id={`import-${field.lang}`}
                  rows={8}
                  value={field.value}
                  onChange={(e) => field.setValue(e.target.value)}
                  placeholder={field.placeholder}
                  className="mt-2 w-full rounded-lg border border-[#E4E0D8] bg-white p-3 text-xs leading-relaxed text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>
            ))}
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#E4E0D8] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E4E0D8] bg-white px-4 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#173D2E]"
            >
              Add Discourse
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
