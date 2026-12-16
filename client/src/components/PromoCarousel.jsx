import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import bannerEveryday from '../assets/banners/banner-everyday.jpg'
import bannerElectronics from '../assets/banners/banner-electronics.jpg'
import bannerOutdoor from '../assets/banners/banner-outdoor.jpg'
import bannerCamera from '../assets/banners/banner-camera.jpg'

// Original, honest promotional copy — no invented discounts or statistics.
// Photography: Unsplash License (see src/assets/banners/ATTRIBUTION.md).
const SLIDES = [
  {
    image: bannerEveryday,
    alt: 'A quality wristwatch available to rent for everyday wear',
    eyebrow: 'RentLoop everyday',
    title: 'Everyday essentials, rented by the hour',
    text: 'Watches, tools and home gear from people near you — booked for exactly the hours you need.',
    cta: 'Browse all items',
    to: '/items',
  },
  {
    image: bannerElectronics,
    alt: 'Headphones ready to rent for music, work and travel',
    eyebrow: 'Electronics',
    title: 'Electronics & audio, on your schedule',
    text: 'Headphones, speakers and work gear with smart daily pricing when you need them longer.',
    cta: 'Explore electronics',
    to: '/items?category=Electronics',
  },
  {
    image: bannerCamera,
    alt: 'A camera available to rent for trips and shoots',
    eyebrow: 'Cameras & gadgets',
    title: 'Cameras for trips, shoots and events',
    text: 'Borrow a camera for a day instead of buying one — verified handovers keep pickups simple.',
    cta: 'See cameras & gadgets',
    to: '/items?category=Gadgets',
  },
  {
    image: bannerOutdoor,
    alt: 'A bicycle ready for a weekend ride',
    eyebrow: 'Outdoor',
    title: 'Outdoor gear for the weekend',
    text: 'Bikes and outdoor kit from local owners, with exact pickup and return times.',
    cta: 'Explore outdoor',
    to: '/items?category=Outdoor',
  },
]

const AUTOPLAY_MS = 4500

export default function PromoCarousel() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const touchStartX = useRef(null)
  const count = SLIDES.length

  const go = useCallback((i) => setIndex(((i % count) + count) % count), [count])
  const next = useCallback(() => go(index + 1), [go, index])
  const prev = useCallback(() => go(index - 1), [go, index])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    if (paused || reducedMotion) return undefined
    const id = setInterval(() => setIndex((i) => (i + 1) % count), AUTOPLAY_MS)
    return () => clearInterval(id)
  }, [paused, reducedMotion, count, index])

  function onTouchStart(e) {
    touchStartX.current = e.touches?.[0]?.clientX ?? null
    setPaused(true)
  }

  function onTouchEnd(e) {
    const startX = touchStartX.current
    touchStartX.current = null
    setPaused(false)
    if (startX == null) return
    const endX = e.changedTouches?.[0]?.clientX ?? startX
    const dx = endX - startX
    if (Math.abs(dx) < 40) return
    if (dx < 0) next()
    else prev()
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Promotions"
      className="relative overflow-hidden rounded-3xl border border-border-soft shadow-soft"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div
        className="flex transition-transform duration-700 ease-in-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {SLIDES.map((slide, i) => (
          <div
            key={slide.title}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={i !== index}
            className="relative h-52 w-full shrink-0 sm:h-64 lg:h-72"
          >
            <img
              src={slide.image}
              alt={slide.alt}
              className="absolute inset-0 h-full w-full object-cover"
              loading={i === 0 ? 'eager' : 'lazy'}
              draggable="false"
            />
            {/* Readability scrim (functional overlay, brand colours only) */}
            <div className="absolute inset-0 bg-forest/45" aria-hidden="true" />
            <div className="relative flex h-full max-w-xl flex-col justify-center px-5 sm:px-8">
              <p className="mb-2 inline-flex w-fit rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-sage-700">
                {slide.eyebrow}
              </p>
              <h2 className="text-2xl font-extrabold leading-tight text-white drop-shadow sm:text-3xl lg:text-4xl">
                {slide.title}
              </h2>
              <p className="mt-2 hidden max-w-md text-sm leading-relaxed text-white/90 sm:block">
                {slide.text}
              </p>
              <Link
                to={slide.to}
                tabIndex={i === index ? 0 : -1}
                className="mt-4 w-fit rounded-full bg-sage-600 px-5 py-2.5 text-sm font-bold text-white shadow-lift transition hover:bg-sage-700"
              >
                {slide.cta}
              </Link>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={prev}
        aria-label="Previous slide"
        className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-forest shadow-soft transition hover:bg-white hover:text-sage-700"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={next}
        aria-label="Next slide"
        className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-forest shadow-soft transition hover:bg-white hover:text-sage-700"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5" role="tablist" aria-label="Choose slide">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.title}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Go to slide ${i + 1}: ${slide.eyebrow}`}
            onClick={() => go(i)}
            className={`h-2.5 rounded-full transition-all ${
              i === index ? 'w-7 bg-white' : 'w-2.5 bg-white/50 hover:bg-white/80'
            }`}
          />
        ))}
      </div>
    </section>
  )
}
