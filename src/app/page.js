
import Link from "next/link";
import { FaInstagram, FaFacebookF } from "react-icons/fa";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <section className="studio-card text-center">

        {/* Identidade da marca */}
        <header className="mb-12">
          <p className="mb-4 text-xs tracking-[0.6em] text-[#673016]">
            STUDIO
          </p>

          <h1
            translate="no"
            className="font-serif text-7xl font-light tracking-[0.12em] text-[#673016]"
          >
            YΛS
          </h1>

          <p className="mt-4 text-[10px] tracking-[0.25em] text-[#673016]">
            NAIL & BROW DESIGN
          </p>

          <p className="mt-6 text-sm tracking-wide text-[#673016]">
            A beleza mora nos detalhes.
          </p>

          <p className="mx-auto mt-4 max-w-xs text-sm leading-7 text-[#673016]/75">
            Seu momento de beleza, cuidado e sofisticação.
          </p>
        </header>

        {/* Links principais */}
        <nav
          aria-label="Links do Studio Yas"
          className="flex flex-col gap-4"
        >
          <Link href="/agendar" className="studio-button">
            Agendar meu horário
          </Link>

          <a
            href="https://wa.me/5512992126289"
            target="_blank"
            rel="noopener noreferrer"
            className="studio-button"
          >
            Fale pelo WhatsApp
          </a>

          <a
            href="/portfoliostudioyas.pdf"
            download="Portfolio-Studio-Yas.pdf"
            className="studio-button"
          >
            Conhecer o portfólio
          </a>
        </nav>

        {/* Rodapé */}
        <footer className="mt-12">
          <div className="mx-auto mb-6 h-px w-16 bg-[#673016]/30" />

          <p className="text-[11px] tracking-[0.2em] text-[#673016]">
            BRUSQUE • SANTA CATARINA
          </p>

          <div className="social-links">
            <a
              href="https://www.instagram.com/studioyas.br/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram do Studio Yas"
              className="social-icon"
            >
              <FaInstagram size={23} />
            </a>

            <a
              href="https://www.facebook.com/yasmin.parga.9"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook do Studio Yas"
              className="social-icon"
            >
              <FaFacebookF size={23} />
            </a>
          </div>

          <p className="mt-6 text-[10px] tracking-wider text-[#673016]/60">
            © 2026 Studio Yas
          </p>

          <Link
            href="/admin"
            className="mt-5 inline-block text-[10px] tracking-wider text-[#673016]/50 transition-colors hover:text-[#673016]"
          >
            Área administrativa
          </Link>
        </footer>

      </section>
    </main>
  );
}
