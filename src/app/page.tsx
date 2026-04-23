import Link from "next/link";
import { ArrowRight, Mail, CreditCard, CalendarCheck, ShoppingCart } from "lucide-react";
import { Logo } from "@/components/Logo";

const FEATURES = [
  {
    icon: Mail,
    title: "The Ghost Inbox",
    body: "Aura reads your emails and drafts perfect replies. Low-priority noise is handled before it reaches you.",
  },
  {
    icon: CreditCard,
    title: "Subscription Assassin",
    body: "Recurring charges you haven't used in 30 days become one-tap cancellations.",
  },
  {
    icon: CalendarCheck,
    title: "The Invisible Scheduler",
    body: "No more Calendly links. Aura finds the right slot and puts it on the calendar.",
  },
  {
    icon: ShoppingCart,
    title: "Lowest-Price Logistics",
    body: "Scan every retailer, apply every code, tap once to buy.",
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
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-medium text-black hover:bg-white/90 transition-colors"
          >
            Get started <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </nav>
      </header>

      <main className="mt-24 flex flex-col items-center text-center">
        <p className="text-xs uppercase tracking-[0.22em] text-white/40">
          Agentic Life OS
        </p>
        <h1 className="mt-4 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          <span className="aura-gradient-text">The End of Admin.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/60">
          Aura is a Ghost Employee for your personal life. It doesn&apos;t ask
          you what to do — it does the work and asks for permission to proceed.
        </p>
        <div className="mt-10 flex items-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-white/90 transition-colors aura-ring"
          >
            Enter Aura <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </main>

      <section className="mt-28 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <div
            key={title}
            className="glass rounded-2xl p-5 transition-colors hover:border-white/15"
          >
            <Icon className="h-5 w-5 text-violet-300" />
            <h3 className="mt-4 text-sm font-medium text-white">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/55">{body}</p>
          </div>
        ))}
      </section>

      <footer className="mt-auto pt-24 pb-6 text-center text-xs text-white/30">
        Permission to proceed.
      </footer>
    </div>
  );
}
