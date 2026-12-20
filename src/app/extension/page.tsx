import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cardUrl, langPair, shareMeta } from "@/lib/alternates";
import { EXT_WORDS, EXT_ZIP_KB } from "@/lib/extWords";
import { asLang } from "@/lib/i18n";
import { LIST_DATE } from "@/lib/listDate";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ searchParams }: PageProps<"/extension">): Promise<Metadata> {
  const sp = await searchParams;
  const t = EXT_WORDS[asLang(one(sp.lang))];
  return { title: t.title, description: t.desc, alternates: langPair("/extension", sp), ...shareMeta(cardUrl(sp)) };
}
/** Reads ?lang= from the URL, so it renders per request. */
export const instant = false;

export default async function ExtensionPage({ searchParams }: PageProps<"/extension">) {
  const lang = asLang(one((await searchParams).lang));
  const t = EXT_WORDS[lang];
  const shots = [
    { src: "/extension/ext-results.png", alt: t.shot1, cap: t.shot1Cap },
    { src: "/extension/ext-trap.png", alt: t.shot2, cap: t.shot2Cap },
  ];
  return (
    <div lang={lang} className="mx-auto max-w-4xl px-5 pt-8">
      <p className="text-sm font-bold text-ink-2">{t.kicker}</p>
      <h1 className="display mt-1 text-4xl font-extrabold leading-tight sm:text-5xl">{t.h1}</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-2">{t.sub}</p>

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href="/wattch-extension.zip" download className="rounded-sm bg-marker px-5 py-3 font-bold text-ink hover:bg-marker-2">
          {t.download}
        </a>
        <span className="text-sm text-ink-2">{t.size(EXT_ZIP_KB)}</span>
      </div>

      <div className="mt-8 space-y-6">
        {shots.map((s) => (
          <figure key={s.src}>
            <Image src={s.src} alt={s.alt} width={1440} height={900} sizes="(min-width: 896px) 856px, 100vw" className="h-auto w-full rounded-sm shadow-[var(--shadow-rule)]" />
            <figcaption className="mt-2 text-sm text-ink-2">{s.cap}</figcaption>
          </figure>
        ))}
      </div>

      <section aria-labelledby="install" className="mt-10 rounded-sm bg-paper p-5 shadow-[var(--shadow-rule)] sm:p-7">
        <h2 id="install" className="text-2xl font-bold">{t.stepsTitle}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          {t.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
        <p className="mt-4 text-sm text-ink-2">{t.storeNote}</p>
      </section>

      <section aria-labelledby="honest" className="mt-6 rounded-sm bg-tint p-5 sm:p-7">
        <h2 id="honest" className="text-2xl font-bold">{t.honestTitle}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          {t.honest.map((s) => <li key={s}>{s}</li>)}
          <li>{t.stale(LIST_DATE[lang], LIST_DATE.en)}</li>
          <li>{t.noData}</li>
        </ul>
      </section>

      <p className="mt-8">
        <Link href={lang === "es" ? "/wall?kwh=1100&lang=es" : "/wall?kwh=1100"} className="font-bold underline decoration-marker decoration-2 underline-offset-4">{t.back}</Link>
      </p>
    </div>
  );
}
