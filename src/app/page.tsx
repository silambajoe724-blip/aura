import Link from "next/link";
import {
  ArrowRight,
  Search,
  Code2,
  PenTool,
  BarChart3,
  Lightbulb,
  Sparkles,
  Zap,
  Shield,
  Globe,
  Layers,
  Users,
  Brain,
  FileText,
} from "lucide-react";
import { Logo } from "@/components/Logo";

const CAPABILITIES = [
  {
    icon: Search,
    title: "Deep Research",
    body: "Multi-source research with structured reports, citations, and actionable insights. Analyze hundreds of data points.",
    color: "text-emerald-400",
  },
  {
    icon: Code2,
    title: "Code Generation",
    body: "Write, debug, and review production-ready code in any language. Full-stack development assistant.",
    color: "text-orange-400",
  },
  {
    icon: PenTool,
    title: "Content Creation",
    body: "Blog posts, emails, marketing copy, documentation — polished, publication-ready content in seconds.",
    color: "text-purple-400",
  },
  {
    icon: BarChart3,
    title: "Data Analysis",
    body: "Process datasets, identify patterns, generate insights. Turn raw data into actionable intelligence.",
    color: "text-cyan-400",
  },
  {
    icon: Lightbulb,
    title: "Creative Thinking",
    body: "Brainstorm ideas, develop concepts, challenge assumptions. Innovation consulting on demand.",
    color: "text-yellow-400",
  },
  {
    icon: FileText,
    title: "Document Builder",
    body: "Generate reports, presentations, plans, and structured documents. Export in any format.",
    color: "text-pink-400",
  },
  {
    icon: Globe,
    title: "Web Browsing",
    body: "Search the internet, gather information, and synthesize findings from across the web.",
    color: "text-blue-400",
  },
  {
    icon: Brain,
    title: "Multi-Model AI",
    body: "Choose your model per task — Claude 3.5, GPT-4o, and more. Use the right tool for every job.",
    color: "text-violet-400",
  },
];

const PRO_FEATURES = [
  {
    icon: Zap,
    title: "All Features Free",
    body: "No paywalls, no premium tiers. Every capability is available to every user.",
  },
  {
    icon: Shield,
    title: "Secure & Private",
    body: "Your conversations are encrypted and never used for training. You own your data.",
  },
  {
    icon: Layers,
    title: "Agent Modes",
    body: "Specialized modes for research, coding, writing, analysis, and creative work.",
  },
  {
    icon: Users,
    title: "Custom Instructions",
    body: "Set persistent instructions so Nexus adapts to your style and preferences.",
  },
];

export default function Landing() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-8">
      <header className="flex items-center justify-between">
        <Logo />
        <nav className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-full px-4 py-2 text-sm text-white/70 hover:text-white transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors"
          >
            Get started <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </nav>
      </header>

      <main className="mt-24 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/5 border border-white/8 px-3.5 py-1.5 mb-6">
          <Sparkles className="h-3.5 w-3.5 text-blue-400" />
          <span className="text-xs text-white/60">All models. All features. Completely free.</span>
        </div>
        <h1 className="max-w-4xl text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
          <span className="nexus-gradient-text">AI Without Limits.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/55">
          Nexus is a general-purpose AI agent that turns your thoughts into
          results. Research, code, write, analyze — choose your model, pick your
          mode, and get real work done.
        </p>
        <div className="mt-10 flex items-center gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-sm font-medium text-white hover:bg-blue-500 transition-colors nexus-ring"
          >
            Start for free <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="#capabilities"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-6 py-3 text-sm font-medium text-white/70 hover:text-white hover:border-white/20 transition-colors"
          >
            See capabilities
          </Link>
        </div>
      </main>

      <section id="capabilities" className="mt-32">
        <div className="text-center mb-12">
          <p className="text-xs uppercase tracking-[0.22em] text-blue-400/80 mb-3">
            Capabilities
          </p>
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Everything you need, in one place
          </h2>
          <p className="mt-3 text-white/50 max-w-xl mx-auto">
            Nexus combines the best AI models with specialized agent modes to handle any task.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map(({ icon: Icon, title, body, color }) => (
            <div
              key={title}
              className="glass rounded-2xl p-5 transition-all hover:border-white/15 hover:bg-white/[0.04]"
            >
              <Icon className={`h-5 w-5 ${color}`} />
              <h3 className="mt-4 text-sm font-medium text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/50">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-28">
        <div className="text-center mb-12">
          <p className="text-xs uppercase tracking-[0.22em] text-cyan-400/80 mb-3">
            Why Nexus
          </p>
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Built different
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {PRO_FEATURES.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="glass rounded-2xl p-6 flex gap-4 transition-all hover:border-white/15"
            >
              <div className="h-10 w-10 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                <Icon className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <h3 className="text-base font-medium text-white">{title}</h3>
                <p className="mt-1 text-sm text-white/50 leading-relaxed">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-28 text-center">
        <div className="glass-strong nexus-ring rounded-3xl p-12 max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-white">Ready to start?</h2>
          <p className="mt-3 text-white/50">
            No credit card. No limits. Just results.
          </p>
          <Link
            href="/login"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-blue-600 px-8 py-3.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors"
          >
            Get started for free <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="mt-24 pb-8 border-t border-white/5 pt-8">
        <div className="flex items-center justify-between">
          <Logo size="sm" />
          <p className="text-xs text-white/25">
            AI Without Limits.
          </p>
        </div>
      </footer>
    </div>
  );
}
