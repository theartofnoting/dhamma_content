import { useEffect } from "react";
import { BOOKS_COPY } from "../data/booksCopy";
import type { SiteLocale } from "../data/i18n";
import type { TextAssetRef } from "../shared/catalog";
import { RailScrollTrack, useHorizontalRail } from "./RailScrollTrack";

interface BookImagesProps {
  images: TextAssetRef[];
  /** Title of the lesson, used to describe the pictures. */
  title: string;
  locale: SiteLocale;
}

/** Pictures at the top of a lesson: one is shown alone, several become a scrolling row. */
export function BookImages({ images, title, locale }: BookImagesProps) {
  const copy = BOOKS_COPY[locale];
  const rail = useHorizontalRail();
  const { railRef, metrics, syncMetrics } = rail;

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const observer = new ResizeObserver(syncMetrics);
    observer.observe(el);
    return () => observer.disconnect();
  }, [railRef, syncMetrics]);

  const isSingle = images.length === 1;
  return (
    <div className="mt-8 max-w-[70ch]">
      <div
        ref={railRef}
        role="group"
        aria-label={copy.images}
        onScroll={syncMetrics}
        className="no-scrollbar flex gap-4 overflow-x-auto max-md:snap-x max-md:snap-proximity"
      >
        {images.map((image, index) => (
          <a
            key={image.path}
            href={image.url}
            target="_blank"
            rel="noopener noreferrer"
            title={copy.openImage}
            className={`snap-start rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)] ${
              isSingle ? "mx-auto" : "shrink-0"
            }`}
          >
            <img
              src={image.url}
              alt={isSingle ? title : `${title} (${index + 1}/${images.length})`}
              draggable={false}
              // The row's width is only known once its pictures have loaded.
              onLoad={syncMetrics}
              className={`rounded-lg border border-[var(--border-subtle)] object-contain ${
                isSingle ? "max-h-[70vh] max-w-full" : "h-[286px] w-auto max-w-none sm:h-[360px]"
              }`}
            />
          </a>
        ))}
      </div>
      {metrics.hasOverflow && (
        <div className="mt-2 flex">
          <RailScrollTrack
            rail={rail}
            label={copy.imagesTrack}
            previousLabel={copy.previousImage}
            nextLabel={copy.nextImage}
          />
        </div>
      )}
    </div>
  );
}
