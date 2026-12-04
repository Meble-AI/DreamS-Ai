"use client";

import Image from "next/image";
import Link from "next/link";
import { addonPrice } from "@/lib/project-addons";

const goldButton = "inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-[#d8aa4c] to-[#f4ca73] px-8 py-5 text-lg font-bold text-black transition hover:scale-[1.02] hover:brightness-110";
const secondaryButton = "inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] px-8 py-5 text-lg font-bold text-white backdrop-blur-xl transition hover:bg-white/[0.1]";

export default function Home() {
  return (
    <main className="overflow-hidden bg-[#07090d] text-white">
      <section className="relative min-h-[calc(100vh-88px)] overflow-hidden">
        <video autoPlay muted loop playsInline className="absolute inset-0 hidden h-full w-full object-cover opacity-35 md:block">
          <source src="/kitchen.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 md:hidden">
          <img src="/mobile-kitchen.jpg" alt="Nowoczesna kuchnia" className="h-full w-full object-cover opacity-35" />
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,9,13,0.99)_0%,rgba(7,9,13,0.9)_45%,rgba(7,9,13,0.45)_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(216,170,76,0.16),transparent_38%)]" />

        <div className="relative z-10 mx-auto flex min-h-[calc(100vh-88px)] max-w-7xl items-center px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-3 rounded-full border border-[#d8aa4c]/25 bg-[#d8aa4c]/10 px-5 py-3 backdrop-blur-xl">
              <span className="h-2.5 w-2.5 rounded-full bg-[#f0c56e] shadow-[0_0_18px_rgba(240,197,110,0.8)]" />
              <span className="text-sm font-semibold text-[#f0c56e]">Projekt kuchni z pomocą sztucznej inteligencji</span>
            </div>

            <h1 className="mt-8 text-5xl font-black leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Nie wyobrażaj sobie swojej kuchni.
              <span className="mt-2 block bg-gradient-to-r from-white via-[#f5ddb0] to-[#d8aa4c] bg-clip-text text-transparent">Zobacz ją.</span>
            </h1>

            <p className="mt-8 max-w-3xl text-lg leading-8 text-gray-300 sm:text-xl">
              Dodaj zdjęcie lub rzut pomieszczenia, podaj wymiary i opisz swój pomysł. DreamS AI przygotuje realistyczną koncepcję kuchni, którą możesz dalej poprawiać przed podjęciem decyzji o zamówieniu mebli.
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              <Link href="/login?redirect=%2Fdashboard" className={goldButton}>Zaprojektuj swoją kuchnię</Link>
              <Link href="/#jak-to-dziala" className={secondaryButton}>Zobacz jak to działa</Link>
            </div>

            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-gray-300">
              <span>✓ Bez programu projektowego</span>
              <span>✓ Możliwość wprowadzania poprawek</span>
              <span>✓ Projekt do pobrania</span>
            </div>
          </div>
        </div>
      </section>

      <section id="jak-to-dziala" className="border-y border-white/10 bg-[#090c11] px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <div className="text-sm font-semibold uppercase tracking-[0.25em] text-[#d8aa4c]">Jak działa DreamS AI</div>
            <h2 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">Od pustego pomieszczenia do wizji Twojej kuchni</h2>
            <p className="mt-5 text-lg leading-8 text-gray-400">Nie musisz znać programów do projektowania. Przekazujesz informacje o pomieszczeniu, a system prowadzi Cię przez kolejne etapy.</p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {[
              { number: "01", title: "Dodaj pomieszczenie", text: "Prześlij zdjęcie lub rzut, podaj wymiary i najważniejsze informacje o kuchni." },
              { number: "02", title: "AI tworzy koncepcję", text: "DreamS AI analizuje przekazane dane i przygotowuje realistyczną wizualizację wnętrza." },
              { number: "03", title: "Poprawiaj i wybierz wariant", text: "Napisz, co chcesz zmienić. Twórz kolejne wersje, porównuj je i pobierz wybrany projekt." },
            ].map((step) => (
              <div key={step.number} className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.05] to-transparent p-7">
                <div className="text-sm font-bold text-[#d8aa4c]">{step.number}</div>
                <h3 className="mt-8 text-2xl font-bold">{step.title}</h3>
                <p className="mt-4 leading-7 text-gray-400">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-3xl text-center">
            <div className="text-sm font-semibold uppercase tracking-[0.25em] text-[#d8aa4c]">Zobacz zanim zamówisz</div>
            <h2 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">Sprawdź pomysł, zanim wydasz pieniądze na kuchnię</h2>
            <p className="mt-5 text-lg leading-8 text-gray-400">Kolor frontów, układ zabudowy czy wyspa mogą wyglądać inaczej niż w wyobraźni. DreamS AI pomaga zobaczyć kierunek projektu wcześniej.</p>
          </div>

          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-[#0c1016]">
              <img src="/mobile-kitchen.jpg" alt="Pomieszczenie i inspiracja do projektu kuchni" className="h-[360px] w-full object-cover opacity-80 sm:h-[460px]" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-7 pt-24">
                <div className="text-sm font-bold uppercase tracking-[0.2em] text-[#d8aa4c]">Twój punkt wyjścia</div>
                <div className="mt-2 text-2xl font-black">Zdjęcie, rzut i Twój pomysł</div>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-[32px] border border-[#d8aa4c]/25 bg-[#0c1016]">
              <img src="/scanner-preview.jpg" alt="Przykładowa wizualizacja DreamS AI" className="h-[360px] w-full object-cover sm:h-[460px]" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-7 pt-24">
                <div className="text-sm font-bold uppercase tracking-[0.2em] text-[#d8aa4c]">DreamS AI</div>
                <div className="mt-2 text-2xl font-black">Realistyczna koncepcja do dalszych poprawek</div>
              </div>
            </div>
          </div>

          <div className="mt-10 text-center"><Link href="/register" className={goldButton}>Sprawdź swój pomysł</Link></div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8" aria-labelledby="oferta">
        <h2 id="oferta" className="text-3xl font-black sm:text-4xl">Od wizualizacji do wykonania kuchni</h2>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
            <h3 className="text-xl font-bold">Wizualizacja</h3>
            <p className="mt-2 font-semibold text-[#f0c56e]">19,99 zł za jeden projekt</p>
            <p className="mt-3 text-gray-300">Odpowiedz na kilka pytań i otrzymaj fotorealistyczną wizualizację. DreamS Meble może wykonać kuchnię na wymiar.</p>
          </article>
          <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
            <h3 className="text-xl font-bold">Kosztorys</h3>
            <p className="mt-2 font-semibold text-[#f0c56e]">Dopłata {addonPrice("estimate")}</p>
            <p className="mt-3 text-gray-300">Pobierz Excel z orientacyjną ceną, zestawieniem szafek i szacunkowym zużyciem materiałów.</p>
          </article>
          <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
            <h3 className="text-xl font-bold">Samodzielny montaż</h3>
            <p className="mt-2 font-semibold text-[#f0c56e]">Dopłata {addonPrice("workshop")}</p>
            <p className="mt-3 text-gray-300">Po kosztorysie możesz dokupić formatki i okucia dla projektów ze standardowymi szafkami.</p>
          </article>
        </div>
        <p className="mt-5 text-gray-300">Zainteresowany wykonaniem przez DreamS Meble? <a href="mailto:kontakt@dreamsai.pl" className="font-semibold text-[#f0c56e] underline">kontakt@dreamsai.pl</a></p>
      </section>

      <section id="scanner" className="bg-[#090c11] px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2 lg:gap-20">
          <div>
            <div className="text-sm font-semibold uppercase tracking-[0.25em] text-[#d8aa4c]">AI Room Scanner</div>
            <h2 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-5xl">Dodaj zdjęcie.<span className="block text-gray-400">DreamS AI przeanalizuje pomieszczenie.</span></h2>
            <p className="mt-7 text-lg leading-8 text-gray-400">System wykorzystuje przekazane zdjęcie, rzut i informacje projektowe, aby rozpoznać układ pomieszczenia i przygotować koncepcję dopasowaną do dostępnej przestrzeni.</p>
            <div className="mt-10 space-y-4">
              {["Analiza układu pomieszczenia", "Uwzględnienie okien, drzwi i przejść", "Praca na podanych wymiarach", "Możliwość wprowadzania kolejnych poprawek", "Zapis historii wersji projektu"].map((item) => (
                <div key={item} className="flex items-center gap-4"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#d8aa4c]/30 bg-[#d8aa4c]/10 text-[#f0c56e]">✓</div><span className="text-lg text-gray-200">{item}</span></div>
              ))}
            </div>
            <Link href="/login?redirect=%2Froom-scanner" className={`${goldButton} mt-10`}>Uruchom AI Room Scanner</Link>
          </div>
          <div className="relative">
            <div className="absolute -inset-4 rounded-[36px] bg-[#d8aa4c]/10 blur-3xl" />
            <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.03] p-3 shadow-2xl">
              <img src="/scanner-preview.jpg" alt="Podgląd AI Room Scanner DreamS AI" className="w-full rounded-[24px] object-cover" />
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-3xl text-center">
            <div className="text-sm font-semibold uppercase tracking-[0.25em] text-[#d8aa4c]">Co otrzymujesz</div>
            <h2 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">Jedno miejsce do rozwijania pomysłu na kuchnię</h2>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              { title: "Wizualizacje", text: "Zobacz koncepcję wnętrza w realistycznej formie." },
              { title: "Warianty i poprawki", text: "Sprawdzaj inne kolory, materiały i rozwiązania." },
              { title: "Historia projektu", text: "Wracaj do wcześniejszych wersji i porównuj pomysły." },
              { title: "Projekt do pobrania", text: "Zachowaj wybrany wariant i informacje projektowe." },
            ].map((item) => (
              <div key={item.title} className="rounded-3xl border border-white/10 bg-[#0c1016] p-6"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#d8aa4c]/10 text-xl text-[#f0c56e]">✦</div><h3 className="mt-6 text-xl font-bold">{item.title}</h3><p className="mt-3 leading-7 text-gray-400">{item.text}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#090c11] px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="text-center"><div className="text-sm font-semibold uppercase tracking-[0.25em] text-[#d8aa4c]">Najczęstsze pytania</div><h2 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">Zanim zaczniesz</h2></div>
          <div className="mt-12 space-y-4">
            {[
              ["Czy muszę umieć projektować?", "Nie. DreamS AI jest przygotowane tak, aby przeprowadzić Cię przez proces na podstawie zdjęcia, wymiarów i opisu."],
              ["Czy mogę zmienić wygenerowany projekt?", "Tak. Możesz przekazywać uwagi i tworzyć kolejne wersje projektu."],
              ["Czy wizualizacja jest dokumentacją wykonawczą?", "Nie. Wizualizacja AI jest koncepcją projektową. Przed wykonaniem mebli wymiary i rozwiązania techniczne powinny zostać zweryfikowane przez wykonawcę."],
              ["Czy mogę pobrać projekt?", "Tak. Wybrany projekt i jego podsumowanie możesz zachować do dalszego wykorzystania."],
            ].map(([q, a]) => (
              <div key={q} className="rounded-2xl border border-white/10 bg-[#0c1016] p-6"><h3 className="text-lg font-bold">{q}</h3><p className="mt-3 leading-7 text-gray-400">{a}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-[36px] border border-[#d8aa4c]/20 bg-[radial-gradient(circle_at_top_right,rgba(216,170,76,0.22),transparent_35%),linear-gradient(135deg,#11161d,#090c11)] px-6 py-16 text-center sm:px-10 lg:px-16">
          <div className="mx-auto max-w-3xl">
            <div className="text-sm font-semibold uppercase tracking-[0.25em] text-[#d8aa4c]">Twoja kuchnia może zacząć się tutaj</div>
            <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">Masz zdjęcie pomieszczenia? Zobacz, co możesz z niego stworzyć.</h2>
            <p className="mt-6 text-lg leading-8 text-gray-300">Załóż konto, wybierz pakiet i rozpocznij własny projekt w DreamS AI.</p>
            <div className="mt-9 flex flex-col justify-center gap-4 sm:flex-row"><Link href="/login?redirect=%2Fdashboard" className={goldButton}>Rozpocznij projekt</Link><Link href="/pricing" className={secondaryButton}>Zobacz pakiety</Link></div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-[#05070a] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-3">
          <div><Image src="/logo.png" alt="DreamS AI" width={210} height={70} className="h-auto w-[190px]" /><p className="mt-5 max-w-sm leading-7 text-gray-500">DreamS AI pomaga zobaczyć koncepcję przyszłej kuchni przed podjęciem decyzji o jej realizacji.</p><div className="mt-4 font-semibold text-[#d8aa4c]">dreamsai.pl</div></div>
          <div><div className="font-bold">Nawigacja</div><div className="mt-5 flex flex-col gap-3 text-gray-400"><Link href="/#jak-to-dziala" className="transition hover:text-[#f0c56e]">Jak to działa</Link><Link href="/pricing" className="transition hover:text-[#f0c56e]">Pakiety</Link><Link href="/login" className="transition hover:text-[#f0c56e]">Logowanie</Link><Link href="/register" className="transition hover:text-[#f0c56e]">Rejestracja</Link></div></div>
          <div><div className="font-bold">Informacje</div><div className="mt-5 flex flex-col gap-3 text-gray-400"><Link href="/privacy-policy" className="transition hover:text-[#f0c56e]">Polityka prywatności</Link><Link href="/terms" className="transition hover:text-[#f0c56e]">Regulamin</Link><Link href="/cookies" className="transition hover:text-[#f0c56e]">Pliki cookies</Link></div></div>
        </div>
        <div className="mx-auto mt-12 max-w-7xl border-t border-white/10 pt-6 text-sm text-gray-600">© {new Date().getFullYear()} DreamS AI. Wszelkie prawa zastrzeżone.</div>
      </footer>
    </main>
  );
}
