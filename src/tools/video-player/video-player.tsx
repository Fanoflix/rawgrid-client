import { Button } from "@/components/ui/button";
import { COMMON_COPY } from "@/copy/common";
import { VIDEO_PLAYER_COPY } from "@/copy/video-player";
import { ACCEPTED_VIDEO_EXTENSIONS } from "@/tools/video-player/lib/constants";
import { useVideoPlayer } from "@/tools/video-player/lib/use-video-player";

export function VideoPlayerTool() {
  const {
    filename,
    videoUrl,
    isDragging,
    error,
    fileInputRef,
    handleFileChange,
    handleBrowseClick,
    handleDragOver,
    handleDragEnter,
    handleDragLeave,
    handleDrop,
    handleClear,
  } = useVideoPlayer();

  return (
    <div className="flex h-full w-full flex-col gap-0">
      <div
        data-overflow-tooltip
        className="flex h-8 items-center justify-between gap-1 border-b border-border px-2"
      >
        <span className="truncate text-10 font-mono text-muted-foreground">
          {filename || VIDEO_PLAYER_COPY.noFile}
        </span>
        <div className="flex gap-0">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleBrowseClick}
          >
            {VIDEO_PLAYER_COPY.browse}
          </Button>
          {videoUrl && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={handleClear}
              className="border-l-0"
            >
              {COMMON_COPY.clear}
            </Button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_VIDEO_EXTENSIONS}
        onChange={handleFileChange}
        className="hidden"
        aria-label={VIDEO_PLAYER_COPY.selectFile}
      />

      <div
        className="flex min-h-0 flex-1 w-full items-center justify-center"
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {videoUrl ? (
          <video src={videoUrl} controls className="max-h-full max-w-full">
            {VIDEO_PLAYER_COPY.unsupportedBrowser}
          </video>
        ) : (
          <div
            className={[
              "flex h-full w-full flex-col items-center justify-center gap-2 border-2 border-dashed transition-colors",
              isDragging ? "border-primary bg-primary/5" : "border-border",
            ].join(" ")}
          >
            <span className="text-xs text-muted-foreground">
              {VIDEO_PLAYER_COPY.dropHint}
            </span>
            <span className="text-10 text-muted-foreground">
              {VIDEO_PLAYER_COPY.supportedFormats}
            </span>
            {error && (
              <span className="text-10 text-destructive">{error}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
