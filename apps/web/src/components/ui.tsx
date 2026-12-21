import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Titre de page : une seule taille forte, une phrase d'aide facultative. */
export function PageHeader({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-trait pb-4">
      <div className="max-w-[60ch]">
        <h1 className="text-2xl font-semibold tracking-[-0.04em] text-encre md:text-3xl">{title}</h1>
        {children ? <p className="mt-1 text-base text-fil">{children}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </header>
  );
}

const BTN = {
  primaire: "bg-encre text-craie hover:bg-encre/85",
  ruban: "bg-ruban text-ruban-encre hover:brightness-110 shadow-[0_0_0_1px_var(--ruban),0_0_24px_-6px_var(--lueur)]",
  secondaire: "bg-transparent text-encre ring-1 ring-inset ring-trait-fort hover:bg-toile-2",
  discret: "text-encre hover:bg-toile-2",
} as const;
export type ButtonVariant = keyof typeof BTN;

export const buttonClass = (v: ButtonVariant = "primaire", extra = "") =>
  `inline-flex h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium tracking-[-0.01em] cursor-pointer transition-[background,box-shadow,filter] duration-[var(--duration-instant)] disabled:opacity-50 disabled:pointer-events-none ${BTN[v]} ${extra}`;

export function Button({ variant = "primaire", className = "", ...p }: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button className={buttonClass(variant, className)} {...p} />;
}

export function ButtonLink({ variant = "primaire", className = "", ...p }: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={buttonClass(variant, className)} {...p} />;
}

/** Panneau de toile : la surface de base de l'interface. */
export function Panel({ className = "", ...p }: ComponentProps<"section">) {
  return <section className={`hud rounded-md bg-toile p-4 ring-1 ring-trait md:p-5 ${className}`} {...p} />;
}

/**
 * État vide : il dit ce qui manque et quoi faire, jamais « rien à afficher ».
 * `steps` seulement quand c'est vraiment une suite d'étapes dans l'ordre.
 */
export function EmptyState({ title, children, steps, actions }: {
  title: string;
  children?: ReactNode;
  steps?: { title: string; text: ReactNode; done?: boolean }[];
  actions?: ReactNode;
}) {
  return (
    <Panel className="max-w-2xl">
      <h2 className="text-lg font-semibold tracking-[-0.02em] text-encre">{title}</h2>
      {children ? <div className="mt-1 max-w-[62ch] text-base text-fil">{children}</div> : null}
      {steps ? (
        <ol className="mt-4 flex flex-col">
          {steps.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[2rem_1fr] gap-x-3 border-t border-trait py-3 first:border-t-0">
              <span
                className={`grid h-7 w-7 place-items-center rounded-xs text-xs font-medium chiffres ${s.done ? "bg-ruban text-ruban-encre" : "text-fil ring-1 ring-inset ring-trait-fort"}`}
                aria-label={s.done ? "Fait" : `Étape ${i + 1}`}
              >
                {s.done ? "OK" : String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="font-medium text-encre">{s.title}</p>
                <div className="text-sm text-fil">{s.text}</div>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {actions ? <div className="mt-4 flex flex-wrap gap-2">{actions}</div> : null}
    </Panel>
  );
}
