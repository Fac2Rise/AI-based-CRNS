import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { cn } from "@/lib/utils"

// Automatically load all images from src/assets/slideshowImg
const imageModules = import.meta.glob<{ default: string }>(
  "@/assets/slideshowImg/*.{jpg,jpeg,png,webp,svg,JPG,JPEG,PNG,WEBP}",
  { eager: true }
)

export const slideshowImages: string[] = Object.values(imageModules).map(
  (mod) => mod.default
)

export interface SlideshowProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Array of image URLs. Defaults to images from assets/slideshowImg */
  images?: string[]
  /** Whether the slideshow should automatically cycle through slides */
  autoPlay?: boolean
  /** Time interval in milliseconds between slide transitions (default: 4000) */
  interval?: number
  /** Whether to pause autoPlay when hovering over the slideshow */
  pauseOnHover?: boolean
  /** Whether to show the previous/next arrow buttons */
  showControls?: boolean
  /** Whether to show the slide indicator dots */
  showIndicators?: boolean
  /** Object position for the images (e.g. "left", "center", "right", "top", "bottom", "top-left") */
  objectPosition?: "left" | "center" | "right" | "top" | "bottom" | "top-left" | "top-right" | "bottom-left" | "bottom-right" | string
  /** Object fit for the images (default: "cover") */
  objectFit?: "cover" | "contain" | "fill" | "none" | "scale-down"
  /** Additional styling classes for the individual <img> elements */
  imageClassName?: string
  /** Callback fired when the active slide changes */
  onSlideChange?: (index: number) => void
}

const positionClassMap: Record<string, string> = {
  left: "object-left",
  center: "object-center",
  right: "object-right",
  top: "object-top",
  bottom: "object-bottom",
  "top-left": "object-left-top",
  "top-right": "object-right-top",
  "bottom-left": "object-left-bottom",
  "bottom-right": "object-right-bottom",
}

const fitClassMap: Record<string, string> = {
  cover: "object-cover",
  contain: "object-contain",
  fill: "object-fill",
  none: "object-none",
  "scale-down": "object-scale-down",
}

export function Slideshow({
  images = slideshowImages,
  autoPlay = true,
  interval = 4000,
  pauseOnHover = true,
  showControls = true,
  showIndicators = true,
  objectPosition = "center",
  objectFit = "cover",
  imageClassName,
  className,
  onSlideChange,
  ...props
}: SlideshowProps) {
  const [currentIndex, setCurrentIndex] = React.useState(0)
  const [isPaused, setIsPaused] = React.useState(false)
  const touchStartX = React.useRef<number | null>(null)

  const slideCount = images.length

  const goToSlide = React.useCallback(
    (index: number) => {
      if (slideCount === 0) return
      const nextIndex = (index + slideCount) % slideCount
      setCurrentIndex(nextIndex)
      onSlideChange?.(nextIndex)
    },
    [slideCount, onSlideChange]
  )

  const nextSlide = React.useCallback(() => {
    goToSlide(currentIndex + 1)
  }, [currentIndex, goToSlide])

  const prevSlide = React.useCallback(() => {
    goToSlide(currentIndex - 1)
  }, [currentIndex, goToSlide])

  // Autoplay effect
  React.useEffect(() => {
    if (!autoPlay || slideCount <= 1 || isPaused) return

    const timer = setInterval(() => {
      nextSlide()
    }, interval)

    return () => clearInterval(timer)
  }, [autoPlay, slideCount, interval, isPaused, nextSlide])

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault()
      prevSlide()
    } else if (e.key === "ArrowRight") {
      e.preventDefault()
      nextSlide()
    }
  }

  // Touch swipe support
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return
    const touchEndX = e.changedTouches[0].clientX
    const diff = touchStartX.current - touchEndX

    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        nextSlide()
      } else {
        prevSlide()
      }
    }
    touchStartX.current = null
  }

  if (slideCount === 0) {
    return (
      <div
        className={cn(
          "flex h-64 w-full items-center justify-center rounded-xl bg-muted text-muted-foreground",
          className
        )}
        {...props}
      >
        No images available
      </div>
    )
  }

  return (
    <div
      role="region"
      aria-label="Image Slideshow"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onMouseEnter={() => pauseOnHover && setIsPaused(true)}
      onMouseLeave={() => pauseOnHover && setIsPaused(false)}
      className={cn(
        "group relative h-full w-full overflow-hidden select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      {...props}
    >
      {/* Slides */}
      {images.map((src, index) => {
        const isActive = index === currentIndex
        return (
          <div
            key={src || index}
            aria-hidden={!isActive}
            className={cn(
              "absolute inset-0 h-full w-full transition-opacity duration-700 ease-in-out",
              isActive
                ? "z-10 opacity-100"
                : "z-0 opacity-0 pointer-events-none"
            )}
          >
            <img
              src={src}
              alt={`Slide ${index + 1}`}
              className={cn(
                "h-full w-full",
                fitClassMap[objectFit] || objectFit,
                positionClassMap[objectPosition] || objectPosition,
                imageClassName
              )}
              loading={index === 0 ? "eager" : "lazy"}
            />
          </div>
        )
      })}

      {/* Previous / Next Controls */}
      {showControls && slideCount > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous slide"
            onClick={prevSlide}
            className="absolute left-3 top-1/2 z-20 -translate-y-1/2 flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-all duration-200 hover:bg-black/70 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2.5} className="size-5" />
          </button>

          <button
            type="button"
            aria-label="Next slide"
            onClick={nextSlide}
            className="absolute right-3 top-1/2 z-20 -translate-y-1/2 flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-all duration-200 hover:bg-black/70 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
          >
            <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2.5} className="size-5" />
          </button>
        </>
      )}

      {/* Indicator Dots */}
      {showIndicators && slideCount > 1 && (
        <div
          role="tablist"
          aria-label="Slideshow indicators"
          className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 backdrop-blur-sm"
        >
          {images.map((_, index) => {
            const isActive = index === currentIndex
            return (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Go to slide ${index + 1}`}
                onClick={() => goToSlide(index)}
                className={cn(
                  "h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80",
                  isActive
                    ? "w-6 bg-white"
                    : "w-2 bg-white/50 hover:bg-white/80"
                )}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Slideshow
