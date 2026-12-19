import { useState } from 'react';
import { Maximize2, X } from 'lucide-react';

export function QuestionMedia({
  src,
  revealed = false,
  compact = false,
}: {
  src?: string;
  revealed?: boolean;
  compact?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  if (!src || failed) return null;

  const isFlag = src.includes('/flags/');
  const isLogic = src.includes('/logic/');

  return (
    <>
      <div
        className={`relative overflow-hidden rounded-[20px] border border-white/15 bg-white/[0.06] backdrop-blur-md shadow-lg shadow-black/25 ${
          compact ? 'mb-2.5' : 'mb-3.5'
        }`}
      >
        {!loaded && (
          <div className={`w-full ${compact ? 'h-32' : 'h-44'} animate-pulse bg-white/10`} />
        )}
        <div
          className={`relative flex items-center justify-center ${
            isFlag ? 'bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-4' : isLogic ? 'bg-[#120C2B] p-1.5' : 'bg-black/30'
          } ${loaded ? '' : 'hidden'}`}
        >
          <img
            src={src}
            alt="Question visual"
            loading="eager"
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            onClick={() => setZoomOpen(true)}
            className={`cursor-zoom-in transition-transform duration-500 ${
              isFlag
                ? `${compact ? 'max-h-28' : 'max-h-36'} w-auto rounded-lg shadow-md border border-white/15`
                : isLogic
                  ? `${compact ? 'max-h-36' : 'max-h-48'} w-full object-contain rounded-[14px]`
                  : `${compact ? 'h-36' : 'h-48'} w-full object-cover ${revealed ? 'scale-100' : 'scale-[1.03]'}`
            }`}
          />
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label="Zoom image"
            className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-black/55 text-white/85 backdrop-blur border border-white/15 hover:bg-black/75 active:scale-95 transition"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFC832] backdrop-blur border border-white/10">
            Visual Round
          </span>
        </div>
      </div>

      {zoomOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={src}
            alt="Question visual zoomed"
            onClick={e => e.stopPropagation()}
            className="max-h-[82vh] max-w-full rounded-2xl border border-white/20 shadow-2xl object-contain"
          />
        </div>
      )}
    </>
  );
}
