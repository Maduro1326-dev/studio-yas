
import Link from "next/link";
import { FaInstagram, FaFacebookF } from "react-icons/fa";

const services = [
  {
    name: "Alongamento Molde F1",
    price: "R$ 190",
    description: "Alongamento com acabamento elegante e sofisticado.",
  },
  {
    name: "Blindagem",
    price: "R$ 130",
    description: "Proteção e resistência para suas unhas naturais.",
  },
  {
    name: "Banho de Gel",
    price: "R$ 160",
    description: "Estrutura e brilho para valorizar suas unhas.",
  },
];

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

          <p className="mt-6 text-sm tracking-wide text-[#673016]">
            A beleza mora nos detalhes.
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

          <Link href="/portfolio" className="studio-button">
            Conhecer o portfólio
          </Link>
        </nav>

        {/* Serviços */}
        <section className="mt-14">
          <div className="mx-auto mb-6 h-px w-16 bg-[#673016]/30" />

          <p className="mb-3 text-[11px] tracking-[0.35em] text-[#673016]">
            NOSSOS SERVIÇOS
          </p>

          <h2 className="mb-8 font-serif text-3xl text-[#3E2118]">
            Um cuidado especial para você
          </h2>

          <div className="grid gap-4">
            {services.map((service) => (
              <div
                key={service.name}
                className="rounded-2xl border border-[#C89B89]/40 bg-[#F4E5DC]/50 p-5 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif text-xl text-[#3E2118]">
                    {service.name}
                  </h3>

                  <span className="shrink-0 font-semibold text-[#673016]">
                    {service.price}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-[#673016]/80">
                  {service.description}
                </p>

                <Link
                  href="/agendar"
                  className="mt-4 inline-block text-sm font-semibold text-[#673016] underline underline-offset-4 transition-opacity hover:opacity-70"
                >
                  Agendar este serviço
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Agendamento online */}
        <section className="mt-12 rounded-2xl bg-[#EAD1BD]/45 px-5 py-8">
          <p className="mb-3 text-[11px] tracking-[0.3em] text-[#673016]">
            SUA EXPERIÊNCIA COMEÇA AQUI
          </p>

          <h2 className="font-serif text-3xl text-[#3E2118]">
            Reserve seu momento
          </h2>

          <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-[#673016]">
            Escolha seu serviço, selecione uma data e encontre
            o melhor horário disponível para você.
          </p>

          <Link
            href="/agendar"
            className="studio-button mt-7 block"
          >
            Ver horários disponíveis
          </Link>
        </section>

        {/* Rodapé */}
        <footer className="mt-12">
          <div className="mx-auto mb-5 h-px w-16 bg-[#673016]/30" />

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

          <p className="mt-5 text-[10px] tracking-wider text-[#673016]/70">
            NAIL DESIGNER
          </p>

          <Link
            href="/admin"
            className="mt-7 inline-block text-[10px] tracking-wider text-[#673016]/50 transition-colors hover:text-[#673016]"
          >
            Área administrativa
          </Link>
        </footer>
      </section>
    </main>
  );
}
