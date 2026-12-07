import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Home rebuilt with the retro-futurist identity (Fase 10, spec 021).
// Original copy and assets from client/src/containers/Home/Home.js are
// reused; routes and asserted text ("CypherDream") are preserved.
export default function Home() {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-border/60">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-grid opacity-30" />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-32 top-10 h-72 w-72 rounded-full bg-primary/25 blur-3xl animate-glow-pulse"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-accent/25 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-14 pt-8 md:grid-cols-2 md:pb-16 md:pt-12">
          <div>
            <p className="font-display text-xs tracking-[0.45em] text-primary">
              CypherDream
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold uppercase leading-[1.05] tracking-tight md:text-6xl">
              The backbone of{" "}
              <span className="text-gradient">digital biology</span> is here
            </h1>
            <p className="mt-6 max-w-xl text-base text-muted-foreground">
              A decentralized peer-to-peer network for sharing biological data
              and scientific services, combining blockchain, IPFS and
              client-side encryption so you keep control of your datasets.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/marketplace"
                className={cn(buttonVariants({ size: "lg" }), "glow")}
              >
                Buy biological data
              </Link>
              <Link
                to="/tutorial"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
              >
                Go to tutorial
              </Link>
            </div>
          </div>

          <div className="relative">
            <div
              aria-hidden
              className="absolute -inset-6 rounded-[2rem] bg-gradient-to-tr from-primary/30 via-brand-violet/20 to-accent/30 blur-2xl"
            />
            <img
              src="/brand/man.jpg"
              alt=""
              className="relative w-full rounded-[1.5rem] border border-border/60 object-cover shadow-neon-lg"
            />
          </div>
        </div>
      </section>

      <section className="relative border-b border-border/60 bg-card/30">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[url('/brand/retro.jpg')] bg-cover bg-center opacity-[0.12]"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-14 md:py-16">
          <h2 className="text-center font-display text-2xl uppercase tracking-[0.12em] text-gradient md:text-3xl">
            What is CypherDream?
          </h2>
          <p className="mx-auto mt-8 max-w-4xl text-justify leading-relaxed text-muted-foreground md:columns-2 md:[column-gap:3rem]">
            CypherDream is a biological data sharing and scientific services
            platform that aims to become the catalyst of the upcoming
            personalized medicine revolution. The platform combines the power of
            blockchain, IPFS and client-side data encryption, giving users full
            control over their datasets. The system is a completely
            decentralized peer-to-peer network, available on different devices.
          </p>
          <div className="mt-10 text-center">
            <Link
              to="/tutorial"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Go to tutorial!
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 md:py-16">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div className="relative order-2 md:order-1">
            <div
              aria-hidden
              className="absolute -inset-4 rounded-[1.75rem] bg-gradient-to-br from-accent/25 to-primary/25 blur-2xl"
            />
            <img
              src="/brand/dna.jpg"
              alt="DNA helix illustration"
              loading="lazy"
              className="relative w-full rounded-[1.25rem] border border-border/60 object-cover shadow-blue"
            />
          </div>
          <div className="order-1 md:order-2">
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight md:text-4xl">
              Buy <span className="text-gradient">biological data</span>
            </h2>
            <p className="mt-4 max-w-lg text-muted-foreground">
              Browse the active catalog, filter by standard metadata and buy
              datasets on-chain. Decryption keys are delivered encrypted to your
              wallet; only the seller can release them.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/marketplace"
                className={cn(buttonVariants({ size: "lg" }))}
              >
                Marketplace
              </Link>
              <Link
                to="/profile"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
              >
                Profile
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden border-t border-border/60">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[url('/brand/join_rev.jpg')] bg-cover bg-center opacity-30"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 scanlines opacity-20"
        />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-14 text-center md:py-16">
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-[0.15em] text-gradient md:text-5xl">
            Join the revolution
          </h2>
          <p className="max-w-xl text-muted-foreground">
            Own your data, control your keys and trade biological knowledge in a
            decentralized marketplace built for the personalized medicine era.
          </p>
          <Link
            to="/marketplace"
            className={cn(buttonVariants({ size: "lg" }), "glow")}
          >
            Enter the marketplace
          </Link>
        </div>
      </section>
    </main>
  );
}
