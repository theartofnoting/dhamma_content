import { useEffect, useMemo } from "react";
import { createOriginalRecordingBell } from "../utils/originalRecordingBell";

/** Native accessible controls; the bell is separate from the intact recording. */
export function OriginalRecordingPlayer({url,label,dockPlaying}: {
  url: string;
  label: string;
  dockPlaying: boolean;
}) {
  const bell = useMemo(()=>createOriginalRecordingBell(),[]);
  useEffect(()=>{
    const onVisibilityChange=()=>bell.visibilityChanged();
    document.addEventListener("visibilitychange",onVisibilityChange);
    return ()=>{
      document.removeEventListener("visibilitychange",onVisibilityChange);
      bell.stop();
    };
  },[bell]);
  useEffect(()=>{ if (dockPlaying) bell.stop(); },[bell,dockPlaying]);

  return (
    <audio className="w-full" controls preload="none" src={url} aria-label={label}
      onPointerDownCapture={e=>bell.prime(e.currentTarget,dockPlaying)}
      onKeyDownCapture={e=>{if(e.key===" " || e.key==="Enter")bell.prime(e.currentTarget,dockPlaying)}}
      onPlay={e=>bell.play(e.currentTarget,dockPlaying)}
      onPlaying={e=>bell.playing(e.currentTarget)}
      onSeeking={()=>bell.seeking()}
      onVolumeChange={e=>bell.volumeChanged(e.currentTarget)}
      onPause={()=>bell.stop()}
      onEnded={()=>bell.stop()}
      onError={()=>bell.stop()}
    />
  );
}
