import { Fragment, useEffect, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Binary,
  Braces,
  Clock,
  Diff,
  FileJson,
  Hourglass,
  KeyRound,
  MessageSquareText,
  Palette,
  Play,
  StickyNote,
  Volume2,
  VolumeX,
  Youtube,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { BRAND_COPY } from "@/copy/brand";
import { LANDING_COPY } from "@/copy/landing";
import { TOOL_COPY } from "@/copy/tools";
import { LINKS } from "@/lib/links";
import type { ToolId } from "@/lib/tool-registry";
import { useSwipeNavigate } from "@/lib/use-swipe-navigate";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";

interface LandingTool {
  id: ToolId;
  icon: LucideIcon;
  credit?: { label: string; href: string };
}

const TOOLS: LandingTool[] = [
  { id: "unix-timestamp", icon: Clock },
  { id: "timer", icon: Hourglass },
  { id: "jwt-decoder", icon: KeyRound },
  { id: "color-picker", icon: Palette },
  { id: "json-prettify", icon: Braces },
  { id: "json-search", icon: FileJson },
  { id: "base64", icon: Binary },
  {
    id: "md-builder",
    icon: MessageSquareText,
    credit: { label: LANDING_COPY.mdBuilderIdeaAuthor, href: LINKS.mdBuilderIdea },
  },
  { id: "differ", icon: Diff },
  { id: "stacked-textareas", icon: StickyNote },
  { id: "video-player", icon: Play },
  { id: "youtube-player", icon: Youtube },
];

const SHOWCASES = [
  { imageName: "focus-mode-showcase", ...LANDING_COPY.showcases.focusMode },
  { imageName: "keyboard-nav-showcase", ...LANDING_COPY.showcases.keyboard },
  { imageName: "spaces-editor-showcase", ...LANDING_COPY.showcases.spaces },
];

function ThemedLandingImage({
  imageName,
  alt,
  className,
}: {
  imageName: string;
  alt: string;
  className: string;
}) {
  return (
    <>
      <img
        src={`landing/${imageName}-light.png`}
        alt={alt}
        className={cn("block dark:hidden", className)}
      />
      <img
        src={`landing/${imageName}.png`}
        alt={alt}
        className={cn("hidden dark:block", className)}
      />
    </>
  );
}

const LAUNCH_VIDEO_CORNERS = [
  "-top-3 -left-3 border-t border-l",
  "-top-3 -right-3 border-t border-r",
  "-bottom-3 -left-3 border-b border-l",
  "-bottom-3 -right-3 border-b border-r",
];

function LaunchVideo() {
  const [isMuted, setIsMuted] = useState(true);

  return (
    <div className="relative">
      <div
        aria-hidden
        className="launch-video-grid pointer-events-none absolute -inset-x-24 -inset-y-20 dark:hidden"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[12%] top-[45%] bottom-0 bg-primary/25 blur-3xl dark:hidden"
      />
      {LAUNCH_VIDEO_CORNERS.map((corner) => (
        <span
          key={corner}
          aria-hidden
          className={cn("absolute size-4 border-primary dark:hidden", corner)}
        />
      ))}
      <div className="relative border border-foreground/15 bg-black shadow-[0_1px_2px_rgb(0_0_0/0.08),0_16px_32px_-8px_rgb(0_0_0/0.25),0_48px_96px_-24px_rgb(0_0_0/0.45)] dark:border-border dark:shadow-none">
        <video
          src="landing/launch.mp4"
          aria-label={LANDING_COPY.videoLabel}
          autoPlay
          loop
          muted={isMuted}
          playsInline
          className="block aspect-video w-full"
        />
        <Button
          size="icon"
          variant="outline"
          aria-label={isMuted ? LANDING_COPY.unmuteVideo : LANDING_COPY.muteVideo}
          onClick={() => setIsMuted((wasMuted) => !wasMuted)}
          className="absolute top-3 right-3 border-white/15 bg-black/50 text-white backdrop-blur hover:bg-black/70 hover:text-white"
        >
          {isMuted ? <VolumeX /> : <Volume2 />}
        </Button>
      </div>
    </div>
  );
}

function isPlainLeftClick(event: MouseEvent<HTMLElement>) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function OpenToolboxButton({ size }: { size: "xs" | "default" }) {
  const swipeNavigate = useSwipeNavigate();

  return (
    <Button
      render={<Link to="/tools" />}
      onClick={(event) => {
        if (!isPlainLeftClick(event)) return;
        event.preventDefault();
        swipeNavigate("/tools");
      }}
      size={size}
      className={size === "default" ? "gap-2 text-sm" : undefined}
    >
      {LANDING_COPY.openToolbox}
      <ArrowRight className={size === "default" ? "size-4" : undefined} />
    </Button>
  );
}

function ContributeButton() {
  return (
    <Button
      render={<a href={LINKS.repository} target="_blank" rel="noopener noreferrer" />}
      nativeButton={false}
      size="default"
      variant="outline"
      className="gap-2 text-sm"
    >
      {LANDING_COPY.contribute}
      <img
        src="github.svg"
        alt={BRAND_COPY.gitHub}
        className="size-3.5 invert dark:invert-0"
      />
    </Button>
  );
}

function CallToActionButtons() {
  return (
    <div className="flex items-center gap-2">
      <OpenToolboxButton size="default" />
      <ContributeButton />
    </div>
  );
}

const NAVBAR_BRAND_REVEAL_SCROLL_PX = 80;

function useHasScrolledPast(thresholdPx: number) {
  const [hasScrolledPast, setHasScrolledPast] = useState(
    () => window.scrollY > thresholdPx,
  );

  useEffect(() => {
    function updateHasScrolledPast() {
      setHasScrolledPast(window.scrollY > thresholdPx);
    }
    window.addEventListener("scroll", updateHasScrolledPast, { passive: true });
    return () => window.removeEventListener("scroll", updateHasScrolledPast);
  }, [thresholdPx]);

  return hasScrolledPast;
}

export function LandingPage() {
  const isNavbarBrandVisible = useHasScrolledPast(
    NAVBAR_BRAND_REVEAL_SCROLL_PX,
  );

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
      <nav className="sticky top-0 z-40 flex items-center justify-between border-b border-border/50 bg-background/80 px-3 py-3 backdrop-blur sm:px-6">
        <span
          aria-hidden={!isNavbarBrandVisible}
          className={cn(
            "flex items-center gap-2 text-sm font-medium tracking-tight transition-all duration-200",
            isNavbarBrandVisible
              ? "translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-1 opacity-0",
          )}
        >
          <span aria-hidden className="rawgrid-logo size-6" />
          <span className="max-sm:sr-only">{BRAND_COPY.name}</span>
        </span>
        <div className="flex items-center gap-2">
          <OpenToolboxButton size="xs" />
          <Button
            size="xs"
            variant="outline"
            nativeButton={false}
            render={
              <a href={LINKS.repository} target="_blank" rel="noopener noreferrer" />
            }
          >
            {BRAND_COPY.starAndContribute}
            <img
              src="github.svg"
              alt={BRAND_COPY.gitHub}
              className="size-3 invert dark:invert-0"
            />
          </Button>
          <ThemeToggle />
        </div>
      </nav>

      <main className="flex flex-1 flex-col items-center justify-center gap-16 px-6 py-20">
        <div className="flex max-w-2xl flex-col items-center gap-6 text-center">
          <h1 className="flex items-center gap-3 text-[2rem]  font-thin tracking-tight sm:text-[3.25rem]">
            <span aria-hidden className="rawgrid-logo size-5 sm:size-8" />
            {BRAND_COPY.name}
          </h1>

          <div className="h-px w-16 bg-primary" />

          <p className="text-base text-muted-foreground">
            {LANDING_COPY.tagline}
          </p>

          <div className="mt-2">
            <CallToActionButtons />
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-13 text-muted-foreground/70">
            {LANDING_COPY.highlights.map((highlight, index) => (
              <Fragment key={highlight}>
                {index > 0 && <span className="text-border">|</span>}
                <span>{highlight}</span>
              </Fragment>
            ))}
          </div>
        </div>

        <div className="flex w-full max-w-5xl flex-col items-center gap-10">
          <LaunchVideo />
          <p className="max-w-2xl px-6 text-center text-base text-muted-foreground leading-relaxed">
            {LANDING_COPY.intro}
          </p>
        </div>

        <section className="w-full max-w-3xl">
          <div className="grid gap-3 sm:grid-cols-2">
            {TOOLS.map((tool) => (
              <div key={tool.id} className="flex items-start gap-3 p-4">
                <tool.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-medium">{TOOL_COPY[tool.id].name}</p>
                  <p className="text-xs text-muted-foreground">
                    {TOOL_COPY[tool.id].summary}
                  </p>
                  {tool.credit && (
                    <p className="text-11 text-muted-foreground/70">
                      {LANDING_COPY.ideaBy}{" "}
                      <a
                        href={tool.credit.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary"
                      >
                        {tool.credit.label}
                      </a>
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex w-full max-w-4xl flex-col gap-16">
          <h2 className="text-center text-lg font-semibold">{LANDING_COPY.featuresTitle}</h2>
          {SHOWCASES.map((showcase) => (
            <div
              key={showcase.title}
              className="grid items-center gap-8 sm:grid-cols-[3fr_2fr]"
            >
              <div>
                <ThemedLandingImage
                  imageName={showcase.imageName}
                  alt={showcase.imageAlt}
                  className="fade-to-background-edges w-full"
                />
              </div>
              <div className="flex flex-col gap-2">
                <h3 className="text-lg font-semibold">{showcase.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {showcase.description}
                </p>
              </div>
            </div>
          ))}
        </section>

        <CallToActionButtons />
      </main>

      <footer className="flex items-center justify-center gap-1 border-t px-6 py-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <span aria-hidden className="rawgrid-logo size-4" />
          {BRAND_COPY.name}
        </span>
        <span>·</span>
        <span>{LANDING_COPY.builtBy}</span>
        <a
          href={LINKS.author}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          {BRAND_COPY.authorSite}
        </a>
        <span>·</span>
        <a
          href={LINKS.repository}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          {BRAND_COPY.gitHub}
        </a>
      </footer>
    </div>
  );
}
