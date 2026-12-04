import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ActivityLogIcon,
  ArrowRightIcon,
  CheckCircledIcon,
  Cross2Icon,
  DesktopIcon,
  EyeOpenIcon,
  HamburgerMenuIcon,
  LayersIcon,
  LightningBoltIcon,
  LockClosedIcon,
  MagicWandIcon,
  PlayIcon,
} from "@radix-ui/react-icons";

import { CompassIcon } from "@/components/icons/CompassIcon";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import {
  HERO_SLIDES,
  HeroBackdropCarousel,
  HeroCarouselControls,
} from "@/routes/public/HeroBackdropCarousel";

const FEATURES = [
  {
    title: "Intent-Based Navigation",
    description:
      "Describe destinations and goals in plain English instead of maintaining fragile CSS or XPath selectors.",
    icon: CompassIcon,
  },
  {
    title: "AI-Powered Intent Understanding",
    description:
      "Parses complex multi-step requests into structured objectives, target domains, and extraction schemas.",
    icon: MagicWandIcon,
  },
  {
    title: "Pre-Execution Intent Preview",
    description:
      "Inspect the generated execution plan and target websites before launching a single browser action.",
    icon: EyeOpenIcon,
  },
  {
    title: "Vision + DOM-Based Browser Automation",
    description:
      "Combines real-time DOM inspection with multimodal vision reasoning to adapt across layout changes.",
    icon: LightningBoltIcon,
  },
  {
    title: "Permission-Aware Execution",
    description:
      "Flags payments, deletions, logins, and form submissions for explicit operator confirmation.",
    icon: LockClosedIcon,
  },
  {
    title: "Intelligent Result Verification",
    description:
      "Validates completed runs against your requested outcome and schema, backed by visual evidence.",
    icon: CheckCircledIcon,
  },
  {
    title: "Live Browser Monitoring",
    description:
      "Watch browser activity step by step over real-time viewport streaming with full action telemetry.",
    icon: DesktopIcon,
  },
  {
    title: "Execution History and Artifacts",
    description:
      "Audit every run with step-by-step screenshots, MP4 recordings, HAR traces, and extracted JSON.",
    icon: ActivityLogIcon,
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Enter Your Intent",
    description:
      "Write what you want accomplished on the web in natural language, with optional data fields or files.",
  },
  {
    step: "02",
    title: "AI Understands Your Goal",
    description:
      "WebIntentOS identifies the websites involved, required authentication, and the structured steps needed.",
  },
  {
    step: "03",
    title: "Preview and Confirm Actions",
    description:
      "Review the Intent Preview and approve any flagged sensitive actions before execution begins.",
  },
  {
    step: "04",
    title: "Browser Executes the Task",
    description:
      "An isolated browser session navigates, clicks, fills forms, and captures data while you monitor live.",
  },
  {
    step: "05",
    title: "Verify and View Results",
    description:
      "Inspect automated outcome verification alongside extracted outputs, screenshots, and full run artifacts.",
  },
] as const;

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

const HERO_CAROUSEL_INTERVAL_MS = 5500;

function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);

  const handleNextSlide = useCallback(() => {
    setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const handlePrevSlide = useCallback(() => {
    setActiveSlide(
      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length,
    );
  }, []);

  useEffect(() => {
    if (isCarouselPaused || HERO_SLIDES.length <= 1) {
      return;
    }
    const timer = window.setInterval(
      handleNextSlide,
      HERO_CAROUSEL_INTERVAL_MS,
    );
    return () => {
      window.clearInterval(timer);
    };
  }, [handleNextSlide, isCarouselPaused]);

  const navLinks = [
    { label: "Home", id: "home" },
    { label: "Features", id: "features" },
    { label: "How It Works", id: "how-it-works" },
    { label: "About", id: "about" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-brand/30">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => scrollToSection("home")}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Logo size="lg" />
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {navLinks.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection(item.id);
                }}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Desktop Auth Buttons */}
          <div className="hidden items-center gap-2.5 md:flex">
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">Login</Link>
            </Button>
            <Button
              asChild
              size="sm"
              className="bg-brand-cta text-brand-cta-foreground hover:bg-brand-cta/90"
            >
              <Link to="/signup">Sign Up</Link>
            </Button>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex items-center gap-2 md:hidden">
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">Login</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? (
                <Cross2Icon className="size-4" />
              ) : (
                <HamburgerMenuIcon className="size-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen ? (
          <div className="border-t border-border/60 bg-background px-4 pb-4 pt-3 md:hidden">
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col space-y-2"
            >
              {navLinks.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(event) => {
                    event.preventDefault();
                    setMobileMenuOpen(false);
                    scrollToSection(item.id);
                  }}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {item.label}
                </a>
              ))}
              <div className="flex gap-2 pt-2">
                <Button asChild variant="outline" className="flex-1">
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                    Login
                  </Link>
                </Button>
                <Button
                  asChild
                  className="flex-1 bg-brand-cta text-brand-cta-foreground hover:bg-brand-cta/90"
                >
                  <Link to="/signup" onClick={() => setMobileMenuOpen(false)}>
                    Sign Up
                  </Link>
                </Button>
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main>
        {/* Hero Section */}
        <section
          id="home"
          onMouseEnter={() => setIsCarouselPaused(true)}
          onMouseLeave={() => setIsCarouselPaused(false)}
          className="relative isolate overflow-hidden border-b border-border/60 py-16 sm:py-24"
        >
          <HeroBackdropCarousel activeIndex={activeSlide} />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand-soft/60 px-3 py-1 text-xs font-medium text-brand">
                <LightningBoltIcon className="size-3.5" />
                <span>AI Browser Automation Operating System</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
                Tell the Web What You Want.{" "}
                <span className="bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
                  Let AI Handle the Rest.
                </span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                WebIntentOS transforms natural-language instructions into
                intelligent browser workflows. Automate repetitive web tasks,
                navigate websites, and achieve your goals with AI-powered
                execution.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  size="lg"
                  className="bg-brand-cta text-brand-cta-foreground shadow-card hover:bg-brand-cta/90"
                >
                  <Link to="/signup">
                    Get Started
                    <ArrowRightIcon className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() => scrollToSection("features")}
                >
                  Explore Features
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircledIcon className="size-3.5 text-emerald-400" />
                  Pre-execution risk preview
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircledIcon className="size-3.5 text-emerald-400" />
                  Live browser viewport stream
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircledIcon className="size-3.5 text-emerald-400" />
                  Evidence-backed verification
                </span>
              </div>
            </div>

            {/* Interactive Execution Pipeline Visual */}
            <div className="lg:col-span-6">
              <div className="wios-surface wios-hero-glow overflow-hidden border-border/80 p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-emerald-400" />
                    <span className="text-xs font-medium text-foreground">
                      WebIntentOS Execution Pipeline
                    </span>
                  </div>
                  <span className="rounded-full border border-border bg-slate-elevation2 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    Intent -&gt; Plan -&gt; Verify
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-border/70 bg-slate-elevation1/90 p-3.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      1. Natural-Language Instruction
                    </p>
                    <p className="mt-1.5 text-sm text-foreground">
                      &ldquo;Open the vendor portal, extract Q4 pricing tiers
                      into JSON, and download the latest invoice PDF.&rdquo;
                    </p>
                  </div>

                  <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/[0.06] p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                        <EyeOpenIcon className="size-3.5" />
                        2. Intent Preview &amp; Permission Gate
                      </span>
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                        Confirmation Required
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                      <li>• Navigate to target portal &amp; authenticate</li>
                      <li>• Parse pricing table &amp; map to JSON schema</li>
                      <li>• Download invoice artifact for audit trail</li>
                    </ul>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border/70 bg-slate-elevation1/90 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                        <PlayIcon className="size-3.5 text-cyan-400" />
                        3. Vision + DOM Execution
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Isolated browser session executing resilient actions
                        with live CDP streaming.
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                        <CheckCircledIcon className="size-3.5" />
                        4. Verified Outcome
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Goal verified with screenshot proof, structured output,
                        and downloadable artifacts.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <HeroCarouselControls
              activeIndex={activeSlide}
              onSelect={setActiveSlide}
              onPrev={handlePrevSlide}
              onNext={handleNextSlide}
            />
          </div>
        </section>

        {/* Features Section */}
        <section
          id="features"
          className="border-b border-border/60 py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                Platform Capabilities
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Built for Reliable, Auditable Browser Automation
              </h2>
              <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                Every workflow pairs autonomous AI reasoning with explicit
                pre-run controls, live observability, and post-run verification.
              </p>
            </div>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="wios-surface group flex flex-col justify-between p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-card-hover"
                  >
                    <div>
                      <div className="flex size-10 items-center justify-center rounded-lg border border-brand/25 bg-brand-soft/60 text-brand">
                        <Icon className="size-5" />
                      </div>
                      <h3 className="mt-4 text-sm font-semibold text-foreground">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {feature.description}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="border-b border-border/60 bg-slate-elevation1/40 py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                How It Works
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                From Plain-English Intent to Verified Execution in Five Steps
              </h2>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-5">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="wios-surface relative flex flex-col p-5"
                >
                  <span className="inline-flex w-fit rounded-md border border-brand/30 bg-brand-soft/70 px-2 py-0.5 font-mono text-xs font-semibold text-brand">
                    {item.step}
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* About & CTA Section */}
        <section id="about" className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="wios-surface wios-hero-glow flex flex-col items-start justify-between gap-8 p-8 md:flex-row md:items-center md:p-10">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
                  <LayersIcon className="size-4" />
                  <span>About WebIntentOS</span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Your Workspace. Isolated, Observable, and AI-Driven.
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  WebIntentOS unifies natural-language task authoring, reusable
                  multi-step Workflow Studio pipelines, persistent browser
                  sessions, and workspace-isolated execution history inside one
                  operator command center.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Button asChild variant="outline" size="lg">
                  <Link to="/login">Login</Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  className="bg-brand-cta text-brand-cta-foreground hover:bg-brand-cta/90"
                >
                  <Link to="/signup">Create Account</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/60 bg-background py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="max-w-sm space-y-2">
            <Logo showTagline size="md" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              AI-powered browser automation transforming natural-language intent
              into previewed, monitored, and verified web execution.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
            <a
              href="#home"
              onClick={(event) => {
                event.preventDefault();
                scrollToSection("home");
              }}
              className="hover:text-foreground"
            >
              Home
            </a>
            <a
              href="#features"
              onClick={(event) => {
                event.preventDefault();
                scrollToSection("features");
              }}
              className="hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={(event) => {
                event.preventDefault();
                scrollToSection("how-it-works");
              }}
              className="hover:text-foreground"
            >
              How It Works
            </a>
            <a
              href="#about"
              onClick={(event) => {
                event.preventDefault();
                scrollToSection("about");
              }}
              className="hover:text-foreground"
            >
              About
            </a>
            <Link to="/login" className="hover:text-foreground">
              Login
            </Link>
            <Link
              to="/signup"
              className="font-medium text-brand hover:underline"
            >
              Sign Up
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-8 max-w-6xl border-t border-border/50 px-4 pt-6 text-xs text-muted-foreground sm:px-6 lg:px-8">
          &copy; {new Date().getFullYear()} WebIntentOS. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

export { LandingPage };
