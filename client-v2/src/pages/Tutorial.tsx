import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Tutorial rewritten to the CURRENT contract behaviour (Fase 10, spec 021):
// the seller has 5 days to deliver the decryption key and IV, there is no
// dispute/rejection flow, and only the seller can reveal the keys. The legacy
// copy (4 days, rejections, freezes and bans) is intentionally NOT reused.

function Step({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3 text-sm text-muted-foreground">
      <span
        aria-hidden
        className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-primary shadow-neon"
      />
      <span>{children}</span>
    </li>
  );
}

function Faq({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details className="group rounded-lg border border-border/70 bg-card/40 px-4 py-3 open:bg-card/60">
      <summary className="cursor-pointer list-none font-display text-sm tracking-wide text-foreground marker:content-none">
        <span className="mr-2 inline-block text-primary transition-transform group-open:rotate-90">
          ›
        </span>
        {question}
      </summary>
      <div className="mt-3 pl-4 text-sm text-muted-foreground">{children}</div>
    </details>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card/40 p-6">
      <h3 className="font-display text-sm uppercase tracking-[0.18em] text-primary">
        {title}
      </h3>
      <div className="mt-4 space-y-3">{children}</div>
    </div>
  );
}

export default function Tutorial() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-14">
      <Badge>Getting started</Badge>
      <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight md:text-5xl">
        Tutorial
      </h1>
      <p className="mt-4 max-w-2xl text-muted-foreground">
        Connect your wallet, browse the catalog and trade biological datasets
        with keys that never leave the seller&apos;s control until a deal is
        made.
      </p>

      <section className="mt-12">
        <h2 className="font-display text-xl uppercase tracking-[0.12em] text-gradient">
          A) Connecting to the Ethereum blockchain
        </h2>
        <ul className="mt-4 space-y-3">
          <Step>
            Install a browser wallet such as MetaMask:{" "}
            <a
              className="text-primary underline underline-offset-4"
              href="https://metamask.io/"
              target="_blank"
              rel="noreferrer"
            >
              metamask.io
            </a>
            .
          </Step>
          <Step>Create or import an account and switch to the configured network.</Step>
          <Step>
            Approve the connection when the app asks for it. Read-only screens
            still work without a wallet.
          </Step>
        </ul>
      </section>

      <section className="mt-12 space-y-6">
        <h2 className="font-display text-xl uppercase tracking-[0.12em] text-gradient">
          B) Platform usage
        </h2>

        <Panel title="As a buyer">
          <ul className="space-y-3">
            <Step>
              In the Marketplace, choose the data class and fill the metadata
              boxes that interest you, then click Search.
            </Step>
            <Step>
              Click Buy on a result. Your wallet will ask you to confirm the
              transaction that deposits the price in custody.
            </Step>
            <Step>
              In Profile, open the purchased dataset and download the file once
              the seller has delivered the decryption key and IV.
            </Step>
            <Step>
              Click Allow withdrawal only when the delivered keys actually
              decrypt the file; this releases the seller&apos;s funds.
            </Step>
            <Step>
              If the seller does not deliver the keys within 5 days, you can
              recover the deposited amount from Profile.
            </Step>
          </ul>
        </Panel>

        <Panel title="As a data owner (seller)">
          <ul className="space-y-3">
            <Step>
              Publish a dataset: select the file and a non-empty seed, then
              confirm the details and the exact price. The upload is encrypted
              and anchored from your browser.
            </Step>
            <Step>
              Store the decryption key and IV shown after the upload. Only you
              can deliver them to a buyer.
            </Step>
            <Step>
              My datasets lists what you own: you can update the price, retire
              (remove) or republish each dataset.
            </Step>
            <Step>
              When a dataset is bought, deliver the decryption key and IV within
              5 days; otherwise the buyer can recover the amount.
            </Step>
            <Step>
              Withdraw your earnings after the buyer allows the withdrawal, or
              after the 5-day window once the buyer can no longer block it.
            </Step>
          </ul>
        </Panel>
      </section>

      <section className="mt-12">
        <h2 className="font-display text-xl uppercase tracking-[0.12em] text-gradient">
          C) F.A.Q.
        </h2>
        <div className="mt-4 space-y-3">
          <Faq question="Buyer: how long do I have to wait for the decryption keys after buying a dataset?">
            The seller has up to 5 days to deliver the decryption key and IV. If
            they are not delivered, you can recover the tokens deposited in the
            contract from your Profile.
          </Faq>
          <Faq question="Buyer: what happens if the decryption keys do not work?">
            The current contract has no dispute or rejection process. If the
            keys do not decrypt the file, do not allow the withdrawal. Once the
            5-day window closes without a valid delivery, you can recover the
            deposited amount from your Profile.
          </Faq>
          <Faq question="Buyer: what does Allow withdrawal do?">
            It releases the funds held in custody to the seller. Use it only
            after you have verified that the delivered keys decrypt your file.
          </Faq>
          <Faq question="Data Owner: what happens when someone buys my dataset?">
            You have 5 days to submit the decryption key and IV. If you do not,
            the buyer can recover the amount deposited in the contract.
          </Faq>
          <Faq question="Data Owner: when can I withdraw the sale amount?">
            After the buyer allows the withdrawal, or after the 5-day window has
            elapsed. Track each deal from your Profile.
          </Faq>
          <Faq question="Who can deliver the decryption keys?">
            Only the seller. The key and IV are delivered encrypted to the
            buyer&apos;s public key, so nobody else can recover them.
          </Faq>
        </div>
      </section>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link to="/marketplace" className={cn(buttonVariants({ size: "lg" }), "glow")}>
          Go to marketplace
        </Link>
        <Link to="/profile" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
          Go to profile
        </Link>
      </div>
    </main>
  );
}
