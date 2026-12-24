import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadAuthorName, saveAuthorName } from "../../services/suggestionLocalStore";
import type { DraftSegment } from "../../shared/burmeseEditingPortal";
import {
  diffParagraph,
  EDITING_ERROR_CATEGORIES,
  findSamePhrase,
  getAcceptedText,
  isEditTooLong,
  judgeEdit,
  looksLikeZawgyi,
  MAX_AUTHOR_LENGTH,
  MAX_COMMENT_LENGTH,
  MAX_RIGHT_LENGTH,
  type EditingErrorCategory,
  type TextEdit,
  type TextSuggestion,
} from "../../shared/burmeseSuggestions";
import type { EditingPortalCopy } from "./editingCopy";
import { ChangeText, quietBtn, solidBtn } from "./SuggestionCard";
import type { SubmitMeta, SuggestionsApi } from "./useSuggestions";

export type ComposerTarget =
  | { mode: "phrase"; segmentIndex: number; start: number; wrongText: string }
  | { mode: "paragraph"; segmentIndex: number }
  | { mode: "edit"; segmentIndex: number; suggestion: TextSuggestion };

interface SuggestionComposerProps {
  copy: EditingPortalCopy;
  target: ComposerTarget;
  segment: DraftSegment;
  segments: readonly DraftSegment[];
  api: SuggestionsApi;
  defaultName: string;
  willSend: boolean;
  onClose: () => void;
  onEditExisting: (s: TextSuggestion) => void;
  onSubmit: (edits: TextEdit[], meta: Omit<SubmitMeta, "audioSeconds">) => void;
  onSaveEdit: (s: TextSuggestion, next: Pick<TextSuggestion, "rightText" | "comment" | "errorType">) => void;
}

const field =
  "w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-[var(--text-primary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)]";

export function SuggestionComposer({
  copy,
  target,
  segment,
  segments,
  api,
  defaultName,
  willSend,
  onClose,
  onEditExisting,
  onSubmit,
  onSaveEdit,
}: SuggestionComposerProps) {
  const { index, isMine } = api;
  const editing = target.mode === "edit" ? target.suggestion : null;
  const initialText = useRef(
    target.mode === "phrase"
      ? target.wrongText
      : target.mode === "edit"
        ? target.suggestion.rightText
        : getAcceptedText(segment, index)
  ).current;
  const [text, setText] = useState(initialText);
  const [comment, setComment] = useState(editing?.comment ?? "");
  const [errorType, setErrorType] = useState<EditingErrorCategory>(editing?.errorType ?? "spelling");
  const [name, setName] = useState(() => loadAuthorName() || defaultName);
  const [showNote, setShowNote] = useState(Boolean(editing?.comment));
  const [alsoElsewhere, setAlsoElsewhere] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
    el.closest("[data-composer]")?.scrollIntoView({ block: "nearest" });
  }, []);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);

  const edits = useMemo((): TextEdit[] => {
    if (target.mode === "paragraph") {
      return text === initialText ? [] : diffParagraph(segment, index, text);
    }
    const rightText = text.replace(/\s*\n\s*/g, " ").trim().normalize("NFC");
    const base =
      target.mode === "phrase"
        ? { start: target.start, wrongText: target.wrongText }
        : {
            start: index.located.get(target.suggestion.id)?.start ?? target.suggestion.start,
            wrongText: target.suggestion.wrongText,
          };
    if (rightText === base.wrongText) return [];
    return [{ segmentIndex: segment.index, ...base, rightText }];
  }, [index, initialText, segment, target, text]);

  const judged = useMemo(
    () => edits.map((edit) => ({ edit, verdict: judgeEdit(segments, index, edit, isMine, editing?.id) })),
    [edits, editing?.id, index, isMine, segments]
  );
  const sendable = judged.filter(
    ({ verdict }) =>
      verdict.kind === "new" ||
      verdict.kind === "alternative" ||
      (verdict.kind === "duplicate" &&
        verdict.existing.suggestion.status === "pending" &&
        !isMine(verdict.existing.suggestion))
  );
  const elsewhere = useMemo(
    () => (editing || edits.length !== 1 ? [] : findSamePhrase(segments, index, edits[0])),
    [editing, edits, index, segments]
  );

  const zawgyi = looksLikeZawgyi(edits.map((e) => e.rightText).join(""));
  const tooLong = edits.some(isEditTooLong);
  const editUnchanged =
    editing !== null &&
    edits[0]?.rightText === editing.rightText &&
    comment.trim() === editing.comment &&
    errorType === editing.errorType;
  const blocked = zawgyi || tooLong || (editing ? edits.length === 0 || editUnchanged : sendable.length === 0);
  const onlyAgreeing = sendable.length === 1 && sendable[0].verdict.kind === "duplicate";
  const isDeletion = edits.length === 1 && edits[0].rightText === "";

  const submit = () => {
    if (blocked) return;
    if (editing) {
      onSaveEdit(editing, { rightText: edits[0].rightText, comment: comment.trim(), errorType });
      return;
    }
    const authorName = name.replace(/@.*/, "").trim().slice(0, MAX_AUTHOR_LENGTH);
    saveAuthorName(authorName);
    onSubmit(
      [...sendable.map((j) => j.edit), ...(alsoElsewhere ? elsewhere : [])],
      { comment, errorType, authorName }
    );
  };

  const total = sendable.length + (alsoElsewhere ? elsewhere.length : 0);
  const submitLabel = editing
    ? copy.saveEditBtn
    : onlyAgreeing
      ? copy.agreeInsteadBtn
      : !willSend
        ? copy.saveDraftBtn
        : isDeletion && total === 1
          ? copy.sendDeleteBtn
          : copy.sendBtn(total);

  return (
    <div
      data-composer
      className="mt-3 scroll-mt-32 scroll-mb-4 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-surface)] p-3.5 sm:p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="composer-text" className="text-xs font-semibold text-[var(--text-primary)]">
          {editing
            ? copy.composerEditTitle
            : target.mode === "paragraph"
              ? copy.composerParagraphTitle
              : copy.composerPhraseTitle}
        </label>
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.cancelBtn}
          className="-my-2 -mr-2 inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {target.mode !== "paragraph" && (
        <p lang="my" className="mb-2 text-[15px] leading-[1.95] break-words text-[#991B1B]">
          <del className="decoration-[#991B1B]/60">
            {target.mode === "phrase" ? target.wrongText : target.suggestion.wrongText}
          </del>
        </p>
      )}
      <textarea
        id="composer-text"
        ref={inputRef}
        lang="my"
        rows={1}
        value={text}
        maxLength={target.mode === "paragraph" ? undefined : MAX_RIGHT_LENGTH}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(e) => setText(e.target.value)}
        className={`${field} block resize-none overflow-hidden py-2 text-[17px] leading-[1.95]`}
      />

      {(judged.length > 1 || (target.mode === "paragraph" && judged.length > 0)) && (
        <ul className="mt-2 max-h-56 overflow-y-auto">
          {judged.map(({ edit }) => (
            <li key={edit.start}>
              <ChangeText copy={copy} wrong={edit.wrongText} right={edit.rightText} />
            </li>
          ))}
        </ul>
      )}

      <div aria-live="polite" className="mt-2 space-y-1.5 text-xs leading-relaxed empty:hidden">
        {zawgyi && <p className="font-medium text-red-700">{copy.zawgyiWarning}</p>}
        {tooLong && <p className="font-medium text-red-700">{copy.tooLongWarning}</p>}
        {judged.map(({ edit, verdict }) => {
          if (verdict.kind === "new") return null;
          if (verdict.kind === "duplicate") {
            const twin = verdict.existing.suggestion;
            return (
              <p key={edit.start} className="text-[var(--text-secondary)]">
                {isMine(twin)
                  ? copy.dupMineNotice
                  : twin.status === "accepted"
                    ? copy.dupAcceptedNotice
                    : copy.dupNotice(twin.authorName)}
              </p>
            );
          }
          if (verdict.kind === "own") {
            const own = verdict.existing.suggestion;
            return (
              <div key={edit.start} className="flex flex-wrap items-center gap-2 text-[var(--text-secondary)]">
                <span>{copy.ownNotice}</span>
                <button type="button" onClick={() => onEditExisting(own)} className={quietBtn}>
                  {copy.editMineBtn}
                </button>
              </div>
            );
          }
          return (
            <div key={edit.start} className="text-amber-900">
              <p>{copy.altNotice}</p>
              {verdict.existing.map((l) => (
                <ChangeText
                  key={l.suggestion.id}
                  copy={copy}
                  wrong={l.suggestion.wrongText}
                  right={l.suggestion.rightText}
                />
              ))}
              {!editing && <p>{copy.altHint}</p>}
            </div>
          );
        })}
      </div>

      {elsewhere.length > 0 && !onlyAgreeing && (
        <label className="mt-2 flex min-h-[40px] cursor-pointer items-center gap-2.5 text-xs text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={alsoElsewhere}
            onChange={(e) => setAlsoElsewhere(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          {copy.sameElsewhere(elsewhere.length)}
        </label>
      )}

      {showNote && (
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-[var(--text-secondary)] sm:col-span-2">
            {copy.noteLabel}
            <textarea
              rows={2}
              value={comment}
              maxLength={MAX_COMMENT_LENGTH}
              onChange={(e) => setComment(e.target.value)}
              className={`${field} mt-1 block py-2 text-base sm:text-sm`}
            />
          </label>
          <label className="block text-xs text-[var(--text-secondary)]">
            {copy.typeLabel}
            <select
              value={errorType}
              onChange={(e) => setErrorType(e.target.value as EditingErrorCategory)}
              className={`${field} mt-1 min-h-[44px] text-base sm:text-sm`}
            >
              {EDITING_ERROR_CATEGORIES.map((key) => (
                <option key={key} value={key}>
                  {copy.errorCategories[key]}
                </option>
              ))}
            </select>
          </label>
          {!editing && (
            <label className="block text-xs text-[var(--text-secondary)]">
              {copy.nameLabel}
              <input
                type="text"
                value={name}
                maxLength={MAX_AUTHOR_LENGTH}
                placeholder="Yogi"
                onChange={(e) => setName(e.target.value)}
                className={`${field} mt-1 min-h-[44px] text-base sm:text-sm`}
              />
            </label>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={blocked}
          onClick={submit}
          className={`${solidBtn} min-h-[44px] text-sm`}
        >
          {submitLabel}
        </button>
        {!showNote && (
          <button
            type="button"
            onClick={() => setShowNote(true)}
            className="min-h-[44px] rounded-lg px-3 text-xs font-medium text-[var(--accent)] hover:underline"
          >
            {copy.noteToggle}
          </button>
        )}
      </div>
    </div>
  );
}
