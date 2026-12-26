import type { MouseEvent } from "react";
import { UNKNOWN_SAYADAW_KEY } from "../shared/catalog";
import { buildDiscourseCatalogPath } from "../utils/listRoute";
import { resolvePublicUrl } from "../services/catalogClient";

interface ReaderCatalogLinksProps {
  lineage: string;
  sayadaw: string;
  displaySayadaw: string;
  onBrowse?: (lineage: string, sayadaw: string) => void;
}

const LINK_STYLE = "font-medium underline decoration-[var(--border-subtle)] underline-offset-4 transition-colors hover:text-[var(--accent)] hover:decoration-[var(--accent)] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

/** Real links support browser Back, opening another tab, keyboard and the SPA route. */
export function ReaderCatalogLinks({lineage,sayadaw,displaySayadaw,onBrowse}: ReaderCatalogLinksProps) {
  const click = (e: MouseEvent<HTMLAnchorElement>, teacher: string) => {
    if (!onBrowse || e.defaultPrevented || e.button!==0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    onBrowse(lineage,teacher);
  };
  return (
    <>
      {onBrowse && sayadaw && sayadaw!==UNKNOWN_SAYADAW_KEY ? (
        <a className={`${LINK_STYLE} text-[var(--text-secondary)]`}
          href={resolvePublicUrl(buildDiscourseCatalogPath(lineage,sayadaw))}
          onClick={e=>click(e,sayadaw)}>{displaySayadaw}</a>
      ) : (
        <span className="font-medium text-[var(--text-secondary)]">{displaySayadaw}</span>
      )}
      {lineage && lineage!==sayadaw && (
        <>
          <span aria-hidden="true">·</span>
          {onBrowse ? (
            <a className={LINK_STYLE} href={resolvePublicUrl(buildDiscourseCatalogPath(lineage))}
              onClick={e=>click(e,"all")}>{lineage}</a>
          ) : <span>{lineage}</span>}
        </>
      )}
    </>
  );
}
