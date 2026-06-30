import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  Tags,
  ListVideo,
  Wand2,
  GripVertical,
  Youtube,
  Instagram,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LandingNavbar } from "@/components/landing/navbar";

const features = [
  {
    icon: ListVideo,
    title: "Playlists for Shorts & Reels",
    description:
      "Group your Instagram Reels and YouTube Shorts into named playlists with an optional description, sorted by upload date or arranged by hand.",
  },
  {
    icon: Tags,
    title: "Tag-based auto tracking",
    description:
      "Tell us the unique hashtag you stamp on your videos. We watch your connected accounts and auto-add every new tagged upload to the right playlist.",
  },
  {
    icon: Wand2,
    title: "AI titles & descriptions",
    description:
      "When a new video lands, our AI reads the titles and descriptions already in the playlist and drafts a matching one for the latest video — you can edit before it's saved.",
  },
  {
    icon: GripVertical,
    title: "Manual drag-and-drop sort",
    description:
      "Prefer to curate by hand? Switch a playlist to manual mode and drag videos into exactly the order you want.",
  },
  {
    icon: Youtube,
    title: "YouTube + Instagram, one place",
    description:
      "Connect both platforms and manage every Short and Reel from a single dashboard instead of juggling two apps.",
  },
  {
    icon: Sparkles,
    title: "One-click auto-upload toggle",
    description:
      "Turn on auto-upload for any playlist with a tracking tag and new matching videos appear automatically, fully titled and described.",
  },
];

const steps = [
  {
    step: "01",
    title: "Sign in & connect accounts",
    description: "Create your account with Google or email, then link your Instagram and YouTube accounts in Settings.",
  },
  {
    step: "02",
    title: "Create a playlist",
    description: "Name it, add an optional description, and (optionally) the unique tag you use in your video captions.",
  },
  {
    step: "03",
    title: "Flip on auto-upload",
    description: "If you added a tag, an auto-upload toggle appears — turn it on and we'll pull matching videos automatically.",
  },
  {
    step: "04",
    title: "Let AI handle the copy",
    description: "Every newly tracked video gets an AI-drafted title and description based on the rest of the playlist.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <LandingNavbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="container flex flex-col items-center gap-8 py-24 text-center md:py-32">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-4 py-1.5 text-xs font-medium text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            AI-powered playlist curation for short-form video
          </div>
          <h1 className="max-w-3xl text-balance text-4xl font-semibold tracking-tight md:text-6xl">
            Turn scattered Reels &amp; Shorts into{" "}
            <span className="bg-gradient-to-r from-primary to-violet-400 bg-clip-text text-transparent">
              organized playlists
            </span>
          </h1>
          <p className="max-w-xl text-balance text-lg text-muted-foreground">
            Track a hashtag, connect your accounts, and watch new videos get sorted, titled, and described automatically.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link href="/signup">
                Start for free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="#how-it-works">See how it works</Link>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">No credit card required &middot; Free, open-source tech under the hood</p>
        </section>

        {/* Social proof strip */}
        <section className="border-y border-border bg-secondary/40 py-6">
          <div className="container flex flex-wrap items-center justify-center gap-x-10 gap-y-3 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <Youtube className="h-4 w-4" /> YouTube Shorts
            </span>
            <span className="flex items-center gap-2">
              <Instagram className="h-4 w-4" /> Instagram Reels
            </span>
            <span className="flex items-center gap-2">
              <Wand2 className="h-4 w-4" /> AI-generated copy
            </span>
            <span className="flex items-center gap-2">
              <Tags className="h-4 w-4" /> Hashtag auto-tracking
            </span>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="container py-24">
          <div className="mx-auto mb-16 max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Everything you need to manage short-form content</h2>
            <p className="mt-3 text-muted-foreground">
              Built for creators who post often and want their best Reels and Shorts organized without manual busywork.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title} className="transition-shadow hover:shadow-md">
                <CardContent className="pt-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mb-2 font-semibold">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="bg-secondary/40 py-24">
          <div className="container">
            <div className="mx-auto mb-16 max-w-2xl text-center">
              <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">How it works</h2>
              <p className="mt-3 text-muted-foreground">From sign-up to a fully self-curating playlist in four steps.</p>
            </div>
            <div className="grid gap-8 md:grid-cols-4">
              {steps.map((s) => (
                <div key={s.step} className="relative">
                  <div className="mb-3 text-3xl font-semibold text-primary/30">{s.step}</div>
                  <h3 className="mb-2 font-semibold">{s.title}</h3>
                  <p className="text-sm text-muted-foreground">{s.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section id="pricing" className="container py-24">
          <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
            <CardContent className="flex flex-col items-center gap-6 py-16 text-center">
              <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Free to run, yours to host</h2>
              <p className="max-w-md text-muted-foreground">
                Reels Playlist is built entirely on open-source, self-hostable infrastructure — no required paid services to get started.
              </p>
              <Button size="lg" asChild>
                <Link href="/signup">
                  Create your first playlist <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="container flex flex-col items-center justify-between gap-4 text-sm text-muted-foreground sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Reels Playlist. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/login" className="hover:text-foreground">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
