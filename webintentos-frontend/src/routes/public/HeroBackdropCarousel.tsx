import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons";

import heroCarousel1 from "@/assets/hero-carousel-1.jpg";
import heroCarousel2 from "@/assets/hero-carousel-2.jpg";
import heroCarousel3 from "@/assets/hero-carousel-3.jpg";
import { cn } from "@/util/utils";

export type HeroSlide = {
  id: string;
  imageSrc: string;
  alt: string;
  label: string;
  objectPosition: string;
};

export const HERO_SLIDES: readonly HeroSlide[] = [
  {
    id: "glass-viewports",
    imageSrc: heroCarousel1,
    alt: "Layered translucent AI browser viewports connected by neural pathways",
    label: "Layered AI Browser Viewports",
    objectPosition: "75% center",
  },
  {
    id: "vision-dom-mesh",
    imageSrc: heroCarousel2,
    alt: "Connected 3D browser frames exchanging real-time Vision and DOM signals",
    label: "Vision + DOM Telemetry Mesh",
    objectPosition: "75% center",
  },
  {
    id: "autonomous-flow",
    imageSrc: heroCarousel3,
    alt: "Refractive neural data ribbons orchestrating autonomous web workflows",
    label: "Autonomous Workflow Orchestration",
    objectPosition: "70% center",
  },
] as const;

type HeroBackdropCarouselProps = {
  slides?: readonly HeroSlide[];
  activeIndex: number;
};

/**
 * Full-bleed cross-fading background carousel with subtle Ken Burns motion
 * and directional scrims so hero foreground typography stays crisp.
 */
function HeroBackdropCarousel({
  slides = HERO_SLIDES,
  activeIndex,
}: HeroBackdropCarouselProps) {
  return (
    <div
      aria-hidden="true"
      data-testid="hero-backdrop-carousel"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        return (
          <div
            key={slide.id}
            data-active={isActive ? "true" : "false"}
            className={cn(
              "absolute inset-0 transition-opacity duration-1000 ease-in-out motion-reduce:transition-none",
              isActive ? "opacity-35 dark:opacity-90" : "opacity-0",
            )}
          >
            <img
              src={slide.imageSrc}
              alt=""
              loading={index === 0 ? "eager" : "lazy"}
              decoding="async"
              style={{
                objectPosition: slide.objectPosition,
                transitionDuration: "6000ms",
              }}
              className={cn(
                "h-full w-full object-cover transition-transform ease-out motion-reduce:transition-none",
                isActive ? "scale-100" : "scale-105",
              )}
            />
          </div>
        );
      })}

      {/* Readability scrims keeping left hero copy high-contrast while letting visuals breathe */}
      <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/70 to-background/30" />
      <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-transparent to-background" />
    </div>
  );
}

type HeroCarouselControlsProps = {
  slides?: readonly HeroSlide[];
  activeIndex: number;
  onSelect: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
};

/**
 * Accessible slide indicator bar allowing visitors to step through hero backdrops.
 */
function HeroCarouselControls({
  slides = HERO_SLIDES,
  activeIndex,
  onSelect,
  onPrev,
  onNext,
}: HeroCarouselControlsProps) {
  const current = slides[activeIndex] ?? slides[0];
  const formattedIndex = String(activeIndex + 1).padStart(2, "0");
  const formattedTotal = String(slides.length).padStart(2, "0");

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Hero background showcase"
      className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border/50 pt-5"
    >
      <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
        <span className="rounded-md border border-border/70 bg-background/70 px-2 py-0.5 font-mono text-[11px] text-foreground backdrop-blur-sm">
          {formattedIndex} / {formattedTotal}
        </span>
        <span className="truncate font-medium text-foreground/85">
          {current?.label}
        </span>
      </div>

      <div className="flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-2 py-1 backdrop-blur-md">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous background slide"
          className="flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeftIcon className="size-3.5" />
        </button>

        <div className="flex items-center gap-1.5 px-1">
          {slides.map((slide, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onSelect(index)}
                aria-label={`Show background slide ${index + 1}: ${slide.label}`}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "w-6 bg-cyan-400"
                    : "w-1.5 bg-muted-foreground/40 hover:bg-muted-foreground/70",
                )}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={onNext}
          aria-label="Next background slide"
          className="flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRightIcon className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

export { HeroBackdropCarousel, HeroCarouselControls };
