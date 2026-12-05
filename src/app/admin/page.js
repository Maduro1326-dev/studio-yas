
"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  Clock,
  Wallet,
  LockKeyhole,
  LogOut,
  History,
  RefreshCw,
  Trash2,
  ArrowLeft,
  Plus,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

const ZONE = "America/Sao_Paulo";

const inputStyle =
  "w-full rounded-xl border border-[#EAD1BD] bg-white p-3 text-[#3E2118]";

const buttonStyle =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#673016] px-4 py-3 font-semibold text-white transition hover:bg-[#A97765] disabled:opacity-50";

const outlineStyle =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#673016] px-4 py-3 font-semibold text-[#673016] hover:bg-[#F4E5DC] disabled:opacity-50";

const dangerStyle =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 px-4 py-3 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50";

const categories = [
  "Unhas em gel",
  "Unhas tradicionais",
  "Sobrancelhas",
  "Personalizado",
];

function localDateTime(date, time) {
  return new Date(`${date}T${time}:00-03:00`).toISOString();
}

function nextDate(date) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function dateKey(value) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function formatDate(value) {
  return new Date(value).toLocaleDateString("pt-BR", {
    timeZone: ZONE,
  });
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString("pt-BR", {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPrice(price) {
  if (price == null) return "Não informado";

  return Number(price).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function monthKey(value) {
  return dateKey(value).slice(0, 7);
}

function whatsappNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");

  if (digits.startsWith("55") && digits.length >= 12) {
    return digits;
  }

  return `55${digits}`;
}

function statusLabel(status) {
  const labels = {
    confirmed: "Confirmado",
    cancelled: "Cancelado",
    completed: "Concluído",
    pending: "Pendente",
  };

  return labels[status] || status;
}

function dayLabel(date) {
  const today = dateKey(new Date());
  const tomorrow = nextDate(today);

  const formatted = new Date(
    `${date}T12:00:00-03:00`
  ).toLocaleDateString("pt-BR", {
    timeZone: ZONE,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  if (date === today) return `Hoje — ${formatted}`;
  if (date === tomorrow) return `Amanhã — ${formatted}`;

  return formatted;
}

export default function AdminPage() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState("agenda");

  const [appointments, setAppointments] = useState([]);
  const [showBooking, setShowBooking] = useState(false);
  const [loadingAgenda, setLoadingAgenda] = useState(false);
  const [agendaError, setAgendaError] = useState("");
  const [agendaMessage, setAgendaMessage] = useState("");

  const [historyMonth, setHistoryMonth] = useState(
    () => monthKey(new Date())
  );

  const [clearingHistory, setClearingHistory] =
    useState(false);

  const [historyMessage, setHistoryMessage] =
    useState("");

  const [blocks, setBlocks] = useState([]);
  const [loadingBlocks, setLoadingBlocks] = useState(false);
  const [blockError, setBlockError] = useState("");
  const [blockMessage, setBlockMessage] = useState("");
  const [savingBlock, setSavingBlock] = useState(false);

  const [blockDate, setBlockDate] = useState("");
  const [blockType, setBlockType] = useState("hours");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("21:00");
  const [reason, setReason] = useState("");

  const [agora, setAgora] = useState(() => Date.now());

  // ATUALIZAÇÃO DO HORÁRIO

  useEffect(() => {
    const interval = setInterval(() => {
      setAgora(Date.now());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  // AUTENTICAÇÃO

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setChecking(false);
      }
    });

    const { data: listener } =
      supabase.auth.onAuthStateChange(
        (_event, nextSession) => {
          setSession(nextSession);
        }
      );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // VERIFICAÇÃO ADMINISTRATIVA

  useEffect(() => {
    let active = true;

    if (!session) {
      setIsAdmin(false);
      setAppointments([]);
      setBlocks([]);
      setChecking(false);
      setShowBooking(false);
      return;
    }

    setChecking(true);
    setIsAdmin(false);

    supabase.rpc("is_studio_admin").then(
      ({ data, error: adminError }) => {
        if (!active) return;

        setIsAdmin(!adminError && data === true);
        setChecking(false);
      }
    );

    return () => {
      active = false;
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (session && isAdmin) {
      carregarAgendamentos();
      carregarBloqueios();
    }
  }, [session?.user?.id, isAdmin]);

  // LOGIN

  async function handleLogin(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (loginError) {
        setError(
          "Não foi possível entrar. Confira e-mail e senha."
        );
      }
    } catch {
      setError("Não foi possível conectar ao servidor.");
    } finally {
      setLoading(false);
    }
  }

  // LOGOUT

  async function handleLogout() {
    await supabase.auth.signOut();

    setAppointments([]);
    setBlocks([]);
    setIsAdmin(false);
    setActiveTab("agenda");
    setShowBooking(false);
    setPassword("");
  }

  // CARREGAR AGENDAMENTOS

  async function carregarAgendamentos() {
    setLoadingAgenda(true);
    setAgendaError("");

    try {
      let registros = [];
      let inicio = 0;
      const tamanhoPagina = 500;

      while (true) {
        const { data, error: queryError } =
          await supabase
            .from("appointments")
            .select(`
              id,
              client_name,
              client_phone,
              starts_at,
              ends_at,
              status,
              services (
                name,
                price,
                category
              )
            `)
            .order("starts_at", { ascending: true })
            .order("id", { ascending: true })
            .range(
              inicio,
              inicio + tamanhoPagina - 1
            );

        if (queryError) throw queryError;

        registros = [...registros, ...(data || [])];

        if (!data || data.length < tamanhoPagina) {
          break;
        }

        inicio += tamanhoPagina;
      }

      setAppointments(registros);
      setAgora(Date.now());

      return true;
    } catch (queryError) {
      console.error(queryError);

      setAgendaError(
        "Não foi possível carregar os agendamentos."
      );

      return false;
    } finally {
      setLoadingAgenda(false);
    }
  }

  // NOVO AGENDAMENTO

  async function agendamentoSalvo() {
    setShowBooking(false);

    const atualizado = await carregarAgendamentos();

    setAgendaMessage(
      atualizado
        ? "Agendamento cadastrado com sucesso!"
        : "Agendamento salvo. Atualize a agenda para visualizar."
    );
  }

  // LIMPAR AGENDA SEM EXCLUIR

  async function limparAgenda() {
    const atualizado = await carregarAgendamentos();

    if (atualizado) {
      setAgendaMessage(
        "Agenda organizada! Os registros anteriores continuam disponíveis no histórico."
      );
    }
  }

  function abrirHistorico() {
    setActiveTab("historico");
    setHistoryMessage("");
    carregarAgendamentos();
  }

  // REMARCAÇÃO

  async function gerarLinkRemarcacao(appointment) {
    const { data: token, error: rpcError } =
      await supabase.rpc(
        "generate_reschedule_token",
        {
          p_appointment_id: appointment.id,
        }
      );

    if (rpcError || !token) {
      alert("Não foi possível gerar o link de remarcação.");
      return;
    }

    const link =
      `https://studioyas.com.br/remarcar?token=${encodeURIComponent(token)}`;

    const nome = appointment.client_name.split(" ")[0];

    const mensagem = `Olá, ${nome}! 💕

Precisamos ajustar o horário do seu atendimento no Studio Yas.

Para sua comodidade, preparamos um link exclusivo para você escolher uma nova data e horário:

${link}

Seu horário atual permanece reservado até você confirmar a alteração.

O link é válido por 48 horas.

Studio Yas — A beleza mora nos detalhes. ✨`;

    const numero = whatsappNumber(
      appointment.client_phone
    );

    window.location.href =
      `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
  }

  // CANCELAMENTO

  async function cancelarAgendamento(appointment) {
    if (appointment.status !== "confirmed") return;

    const confirmar = window.confirm(
      `Deseja cancelar o agendamento de ${appointment.client_name}?`
    );

    if (!confirmar) return;

    const { data, error: rpcError } =
      await supabase.rpc(
        "cancel_studio_appointment",
        {
          p_appointment_id: appointment.id,
        }
      );

    if (rpcError) {
      alert("Erro ao cancelar: " + rpcError.message);
      return;
    }

    if (data !== true) {
      alert(
        "Esse agendamento já foi alterado ou cancelado."
      );

      await carregarAgendamentos();
      return;
    }

    await carregarAgendamentos();

    const mensagem = `Olá, ${appointment.client_name}! 💗

Aqui é do Studio Yas.

Seu agendamento precisou ser cancelado.

Pedimos desculpas pelo inconveniente!

Você pode escolher uma nova data e horário pelo nosso site:

https://studioyas.com.br/agendar

✨ A beleza mora nos detalhes.`;

    const numero = whatsappNumber(
      appointment.client_phone
    );

    const abrirWhatsApp = window.confirm(
      "Agendamento cancelado com sucesso!\n\nDeseja abrir o WhatsApp para avisar a cliente?"
    );

    if (abrirWhatsApp) {
      window.location.href =
        `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
    }
  }

  // SEPARAÇÃO AUTOMÁTICA DA AGENDA E HISTÓRICO

  const historico = appointments.filter(
    (appointment) =>
      appointment.status === "cancelled" ||
      new Date(appointment.ends_at).getTime() < agora
  );

  const historicoMes = historico
    .filter(
      (appointment) =>
        monthKey(appointment.starts_at) === historyMonth
    )
    .sort(
      (a, b) =>
        new Date(b.starts_at) - new Date(a.starts_at)
    );

  const agendamentosVisiveis = appointments
    .filter(
      (appointment) =>
        appointment.status !== "cancelled" &&
        new Date(appointment.ends_at).getTime() >= agora
    )
    .sort(
      (a, b) =>
        new Date(a.starts_at) - new Date(b.starts_at)
    );

  // AGRUPAMENTO POR DATA

  const agendaAgrupada = agendamentosVisiveis.reduce(
    (groups, appointment) => {
      const date = dateKey(appointment.starts_at);

      if (!groups[date]) {
        groups[date] = [];
      }

      groups[date].push(appointment);

      return groups;
    },
    {}
  );

  const diasAgenda = Object.keys(agendaAgrupada).sort();

  // EXCLUSÃO DO HISTÓRICO

  async function limparHistorico(tudo = false) {
    if (!isAdmin || clearingHistory || loadingAgenda) {
      return;
    }

    if (!tudo && !historyMonth) {
      alert("Selecione um mês.");
      return;
    }

    const registros = tudo ? historico : historicoMes;

    if (!registros.length) {
      alert("Não existem registros para excluir.");
      return;
    }

    const confirmar = window.confirm(
      tudo
        ? "Deseja excluir definitivamente todos os registros do histórico?"
        : `Deseja excluir definitivamente o histórico de ${historyMonth}?`
    );

    if (!confirmar) return;

    const palavra = window.prompt(
      "Esta ação é permanente. Digite EXCLUIR para confirmar."
    );

    if (palavra !== "EXCLUIR") return;

    setClearingHistory(true);
    setAgendaError("");
    setHistoryMessage("");

    try {
      const { data, error: rpcError } =
        await supabase.rpc(
          "clear_studio_history",
          {
            p_ids: registros.map(
              (registro) => registro.id
            ),
          }
        );

      if (rpcError) throw rpcError;

      const atualizado = await carregarAgendamentos();

      setHistoryMessage(
        atualizado
          ? `${data} registro(s) excluído(s) com sucesso.`
          : `${data} registro(s) excluído(s). Atualize a página para conferir.`
      );
    } catch (rpcError) {
      setAgendaError(
        "Não foi possível limpar o histórico: " +
          rpcError.message
      );
    } finally {
      setClearingHistory(false);
    }
  }

  // CARREGAR BLOQUEIOS

  async function carregarBloqueios() {
    setLoadingBlocks(true);
    setBlockError("");

    try {
      const { data, error: queryError } =
        await supabase
          .from("blocked_times")
          .select("id, starts_at, ends_at, reason")
          .order("starts_at", { ascending: true });

      if (queryError) throw queryError;

      setBlocks(data || []);
    } catch (queryError) {
      console.error(queryError);

      setBlockError(
        "Não foi possível carregar os bloqueios."
      );
    } finally {
      setLoadingBlocks(false);
    }
  }

  // CRIAR BLOQUEIO

  async function criarBloqueio(event) {
    event.preventDefault();

    setBlockError("");
    setBlockMessage("");

    if (!blockDate) {
      setBlockError("Escolha uma data.");
      return;
    }

    if (
      blockType === "hours" &&
      (!startTime ||
        !endTime ||
        endTime <= startTime)
    ) {
      setBlockError(
        "O horário final deve ser posterior ao inicial."
      );

      return;
    }

    setSavingBlock(true);

    try {
      const starts_at = localDateTime(
        blockDate,
        blockType === "day" ? "00:00" : startTime
      );

      const ends_at =
        blockType === "day"
          ? localDateTime(
              nextDate(blockDate),
              "00:00"
            )
          : localDateTime(blockDate, endTime);

      const { error: insertError } =
        await supabase
          .from("blocked_times")
          .insert({
            starts_at,
            ends_at,
            reason: reason.trim() || null,
          });

      if (insertError) {
        setBlockError(
          insertError.code === "23P01"
            ? "Esse período já possui um bloqueio."
            : `Não foi possível salvar: ${insertError.message}`
        );
      } else {
        setBlockMessage(
          "Bloqueio salvo com sucesso!"
        );

        setReason("");

        await carregarBloqueios();
      }
    } catch {
      setBlockError(
        "Não foi possível criar o bloqueio."
      );
    } finally {
      setSavingBlock(false);
    }
  }

  // REMOVER BLOQUEIO

  async function removerBloqueio(block) {
    const confirmar = window.confirm(
      `Remover bloqueio de ${formatDate(block.starts_at)} às ${formatTime(block.starts_at)}?`
    );

    if (!confirmar) return;

    setBlockError("");
    setBlockMessage("");

    const { error: deleteError } =
      await supabase
        .from("blocked_times")
        .delete()
        .eq("id", block.id);

    if (deleteError) {
      setBlockError(
        "Não foi possível remover o bloqueio."
      );
    } else {
      setBlockMessage("Bloqueio removido.");

      await carregarBloqueios();
    }
  }

  // ABAS PRINCIPAIS

  const tabs = [
    {
      id: "agenda",
      label: "Agenda",
      icon: CalendarDays,
    },
    {
      id: "bloqueios",
      label: "Bloqueios",
      icon: Clock,
    },
    {
      id: "financeiro",
      label: "Financeiro",
      icon: Wallet,
    },
  ];

  // CARD DE AGENDAMENTO

  function renderAppointment(
    appointment,
    showActions = false
  ) {
    const podeAlterar =
      showActions &&
      appointment.status === "confirmed" &&
      new Date(appointment.ends_at).getTime() >= agora;

    return (
      <div
        key={appointment.id}
        className="rounded-2xl border border-[#EAD1BD] bg-[#F4E5DC] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">

          <div>
            <p className="mb-1 text-sm font-semibold text-[#A97765]">
              {formatTime(appointment.starts_at)}
              {" às "}
              {formatTime(appointment.ends_at)}
            </p>

            <h3 className="text-lg font-semibold text-[#673016]">
              {appointment.client_name}
            </h3>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-sm ${
              appointment.status === "cancelled"
                ? "bg-red-100 text-red-700"
                : "bg-white text-[#673016]"
            }`}
          >
            {statusLabel(appointment.status)}
          </span>
        </div>

        {appointment.services?.category && (
          <p className="mt-3 text-xs font-medium uppercase tracking-wide text-[#A97765]">
            {appointment.services.category}
          </p>
        )}

        <p className="mt-2 text-[#3E2118]">
          Serviço:{" "}
          {appointment.services?.name ??
            "Não informado"}
        </p>

        <p className="mt-1 text-[#3E2118]">
          WhatsApp: {appointment.client_phone}
        </p>

        <p className="mt-1 text-[#3E2118]">
          Data: {formatDate(appointment.starts_at)}
        </p>

        <p className="mt-2 font-semibold text-[#673016]">
          Valor:{" "}
          {formatPrice(appointment.services?.price)}
        </p>

        {podeAlterar && (
          <div className="mt-4 flex flex-wrap gap-3">

            <button
              type="button"
              onClick={() =>
                cancelarAgendamento(appointment)
              }
              className="rounded-xl border border-red-300 px-4 py-2 text-red-700 hover:bg-red-50"
            >
              Cancelar agendamento
            </button>

            <button
              type="button"
              onClick={() =>
                gerarLinkRemarcacao(appointment)
              }
              className="rounded-xl bg-[#673016] px-4 py-2 text-white hover:bg-[#A97765]"
            >
              Solicitar remarcação
            </button>

          </div>
        )}
      </div>
    );
  }

  // TELA DE CARREGAMENTO

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4E5DC]">
        <p className="text-[#673016]">
          Carregando...
        </p>
      </main>
    );
  }

  // TELA DE LOGIN

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4E5DC] px-4">

        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-3xl bg-white p-8 shadow-lg"
        >
          <div className="mb-8 text-center">

            <LockKeyhole
              size={30}
              className="mx-auto mb-4 text-[#673016]"
            />

            <h1 className="font-serif text-4xl text-[#673016]">
              Studio Yas
            </h1>

            <p className="mt-2 text-[#A97765]">
              Acesso administrativo
            </p>

          </div>

          <input
            type="email"
            placeholder="E-mail"
            autoComplete="email"
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            required
            className={`${inputStyle} mb-4`}
          />

          <input
            type="password"
            placeholder="Senha"
            autoComplete="current-password"
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            required
            className={`${inputStyle} mb-4`}
          />

          {error && (
            <p className="mb-4 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`${buttonStyle} w-full`}
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>

        </form>
      </main>
    );
  }

  // ACESSO NÃO AUTORIZADO

  if (!isAdmin) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F4E5DC] px-4 text-center">

        <h1 className="font-serif text-3xl text-[#673016]">
          Acesso não autorizado
        </h1>

        <p className="text-[#3E2118]">
          Esta conta não tem permissão para
          administrar o Studio Yas.
        </p>

        <button
          onClick={handleLogout}
          className={buttonStyle}
        >
          Sair
        </button>

      </main>
    );
  }

  // PAINEL ADMINISTRATIVO

  return (
    <main className="min-h-screen bg-[#F4E5DC] px-4 py-10">

      <div className="mx-auto max-w-5xl">

        <header className="mb-8 flex items-center justify-between gap-3">

          <div>
            <h1 className="font-serif text-4xl text-[#673016]">
              Studio Yas
            </h1>

            <p className="mt-2 text-[#A97765]">
              Painel Administrativo
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-xl border border-[#673016] px-4 py-2 text-[#673016]"
          >
            <LogOut size={18} />
            Sair
          </button>

        </header>

        <div className="rounded-3xl bg-white p-6 shadow-lg">

          {/* MENU PRINCIPAL */}

          <div className="mb-8 flex flex-wrap gap-3">

            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 rounded-xl px-5 py-3 ${
                  activeTab === id ||
                  (id === "agenda" &&
                    activeTab === "historico")
                    ? "bg-[#673016] text-white"
                    : "bg-[#F4E5DC] text-[#673016]"
                }`}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}

          </div>

          {/* AGENDA */}

          {activeTab === "agenda" && (
            <section>

              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

                <h2 className="text-2xl font-semibold text-[#3E2118]">
                  Agenda de clientes
                </h2>

                <button
                  type="button"
                  onClick={() => {
                    setAgendaMessage("");
                    setShowBooking(true);
                  }}
                  disabled={showBooking}
                  className={buttonStyle}
                >
                  <Plus size={20} />
                  Novo agendamento
                </button>

              </div>

              {/* FORMULÁRIO MANUAL */}

              {showBooking && (
                <ManualBooking
                  onClose={() => setShowBooking(false)}
                  onSaved={agendamentoSalvo}
                />
              )}

              {/* CONTROLES DA AGENDA */}

              <div className="mb-6 flex flex-wrap gap-2">

                <button
                  type="button"
                  onClick={limparAgenda}
                  disabled={loadingAgenda}
                  className={outlineStyle}
                >
                  <Trash2 size={17} />
                  Limpar agenda
                </button>

                <button
                  type="button"
                  onClick={carregarAgendamentos}
                  disabled={loadingAgenda}
                  className={buttonStyle}
                >
                  <RefreshCw size={17} />
                  Atualizar
                </button>

                <button
                  type="button"
                  onClick={abrirHistorico}
                  className={outlineStyle}
                >
                  <History size={17} />
                  Histórico
                </button>

              </div>

              {/* RESUMO DA AGENDA */}

              <div className="mb-6 grid grid-cols-2 gap-4">

                <div className="rounded-2xl border border-[#EAD1BD] p-4">

                  <p className="text-sm text-[#A97765]">
                    Atendimentos de hoje
                  </p>

                  <p className="mt-2 text-3xl font-semibold text-[#673016]">
                    {agendamentosVisiveis.filter(
                      (appointment) =>
                        dateKey(appointment.starts_at) ===
                        dateKey(new Date())
                    ).length}
                  </p>

                </div>

                <div className="rounded-2xl border border-[#EAD1BD] p-4">

                  <p className="text-sm text-[#A97765]">
                    Agendamentos ativos
                  </p>

                  <p className="mt-2 text-3xl font-semibold text-[#673016]">
                    {agendamentosVisiveis.length}
                  </p>

                </div>

              </div>

              {agendaMessage && (
                <p className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-700">
                  {agendaMessage}
                </p>
              )}

              {loadingAgenda && (
                <p className="mb-4 text-[#A97765]">
                  Carregando agenda...
                </p>
              )}

              {agendaError && (
                <p className="mb-4 text-red-600">
                  {agendaError}
                </p>
              )}

              {!loadingAgenda &&
                !agendaError &&
                agendamentosVisiveis.length === 0 && (
                  <p className="rounded-xl bg-[#F4E5DC] p-5 text-center text-[#A97765]">
                    Nenhum agendamento ativo.
                  </p>
                )}

              {/* AGENDA AGRUPADA POR DIA */}

              <div className="space-y-8">

                {diasAgenda.map((date) => (
                  <section key={date}>

                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EAD1BD] pb-3">

                      <h3 className="flex items-center gap-2 text-lg font-semibold capitalize text-[#673016]">

                        <CalendarDays size={20} />

                        {dayLabel(date)}

                      </h3>

                      <span className="text-sm text-[#A97765]">
                        {agendaAgrupada[date].length}
                        {" atendimento(s)"}
                      </span>

                    </div>

                    <div className="space-y-3">

                      {agendaAgrupada[date].map(
                        (appointment) =>
                          renderAppointment(
                            appointment,
                            true
                          )
                      )}

                    </div>

                  </section>
                ))}

              </div>

            </section>
          )}

          {/* HISTÓRICO */}

          {activeTab === "historico" && (
            <section>

              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

                <h2 className="flex items-center gap-2 text-2xl font-semibold text-[#3E2118]">
                  <History size={24} />
                  Histórico
                </h2>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTab("agenda")
                  }
                  className={outlineStyle}
                >
                  <ArrowLeft size={17} />
                  Voltar à agenda
                </button>

              </div>

              <div className="mb-6 rounded-2xl bg-[#F4E5DC] p-5">

                <label
                  htmlFor="history-month"
                  className="mb-2 block font-semibold text-[#673016]"
                >
                  Histórico do mês
                </label>

                <input
                  id="history-month"
                  type="month"
                  value={historyMonth}
                  onChange={(event) => {
                    setHistoryMonth(
                      event.target.value
                    );

                    setHistoryMessage("");
                  }}
                  className={inputStyle}
                />

                <div className="mt-4 flex flex-wrap gap-2">

                  <button
                    type="button"
                    onClick={carregarAgendamentos}
                    disabled={
                      loadingAgenda ||
                      clearingHistory
                    }
                    className={buttonStyle}
                  >
                    <RefreshCw size={17} />
                    Atualizar
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      limparHistorico(false)
                    }
                    disabled={
                      clearingHistory ||
                      loadingAgenda ||
                      !historicoMes.length ||
                      !!agendaError
                    }
                    className={dangerStyle}
                  >
                    <Trash2 size={17} />
                    Limpar histórico do mês
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      limparHistorico(true)
                    }
                    disabled={
                      clearingHistory ||
                      loadingAgenda ||
                      !historico.length ||
                      !!agendaError
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-3 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    <Trash2 size={17} />
                    Limpar tudo
                  </button>

                </div>

              </div>

              <div className="mb-6 grid grid-cols-2 gap-4">

                <div className="rounded-2xl border border-[#EAD1BD] p-4">

                  <p className="text-sm text-[#A97765]">
                    Registros no mês
                  </p>

                  <p className="mt-2 text-3xl font-semibold text-[#673016]">
                    {historicoMes.length}
                  </p>

                </div>

                <div className="rounded-2xl border border-[#EAD1BD] p-4">

                  <p className="text-sm text-[#A97765]">
                    Histórico total carregado
                  </p>

                  <p className="mt-2 text-3xl font-semibold text-[#673016]">
                    {historico.length}
                  </p>

                </div>

              </div>

              {loadingAgenda && (
                <p className="mb-4 text-[#A97765]">
                  Carregando histórico...
                </p>
              )}

              {clearingHistory && (
                <p className="mb-4 text-[#A97765]">
                  Excluindo registros...
                </p>
              )}

              {agendaError && (
                <p className="mb-4 text-red-600">
                  {agendaError}
                </p>
              )}

              {historyMessage && (
                <p className="mb-4 rounded-xl bg-green-50 p-3 text-green-700">
                  {historyMessage}
                </p>
              )}

              {!loadingAgenda &&
                !agendaError &&
                historicoMes.length === 0 && (
                  <p className="text-[#A97765]">
                    Nenhum registro encontrado neste mês.
                  </p>
                )}

              <div className="space-y-4">

                {historicoMes.map(
                  (appointment) =>
                    renderAppointment(
                      appointment,
                      false
                    )
                )}

              </div>

              <p className="mt-6 text-sm text-[#A97765]">
                O histórico contém agendamentos
                cancelados ou com horário encerrado.
                A exclusão é permanente e pode afetar
                os futuros relatórios financeiros.
              </p>

            </section>
          )}

          {/* BLOQUEIOS */}

          {activeTab === "bloqueios" && (
            <section>

              <h2 className="mb-2 text-2xl font-semibold text-[#3E2118]">
                Bloqueio de horários
              </h2>

              <p className="mb-6 text-[#A97765]">
                Selecione um dia inteiro ou um
                intervalo para deixar indisponível.
              </p>

              <form
                onSubmit={criarBloqueio}
                className="space-y-4 rounded-2xl bg-[#F4E5DC] p-5"
              >

                <div>

                  <label
                    htmlFor="block-date"
                    className="mb-1 block font-medium text-[#3E2118]"
                  >
                    Data
                  </label>

                  <input
                    id="block-date"
                    type="date"
                    required
                    value={blockDate}
                    onChange={(event) =>
                      setBlockDate(
                        event.target.value
                      )
                    }
                    className={inputStyle}
                  />

                </div>

                <div>

                  <label
                    htmlFor="block-type"
                    className="mb-1 block font-medium text-[#3E2118]"
                  >
                    Tipo de bloqueio
                  </label>

                  <select
                    id="block-type"
                    value={blockType}
                    onChange={(event) =>
                      setBlockType(
                        event.target.value
                      )
                    }
                    className={inputStyle}
                  >

                    <option value="hours">
                      Intervalo de horas
                    </option>

                    <option value="day">
                      Dia inteiro
                    </option>

                  </select>

                </div>

                {blockType === "hours" && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    <div>

                      <label
                        htmlFor="block-start"
                        className="mb-1 block font-medium text-[#3E2118]"
                      >
                        Início
                      </label>

                      <input
                        id="block-start"
                        type="time"
                        required
                        value={startTime}
                        onChange={(event) =>
                          setStartTime(
                            event.target.value
                          )
                        }
                        className={inputStyle}
                      />

                    </div>

                    <div>

                      <label
                        htmlFor="block-end"
                        className="mb-1 block font-medium text-[#3E2118]"
                      >
                        Fim
                      </label>

                      <input
                        id="block-end"
                        type="time"
                        required
                        value={endTime}
                        onChange={(event) =>
                          setEndTime(
                            event.target.value
                          )
                        }
                        className={inputStyle}
                      />

                    </div>

                  </div>
                )}

                <div>

                  <label
                    htmlFor="block-reason"
                    className="mb-1 block font-medium text-[#3E2118]"
                  >
                    Motivo (opcional)
                  </label>

                  <input
                    id="block-reason"
                    value={reason}
                    onChange={(event) =>
                      setReason(
                        event.target.value
                      )
                    }
                    placeholder="Ex.: folga, compromisso, férias"
                    className={inputStyle}
                  />

                </div>

                <button
                  type="submit"
                  disabled={savingBlock}
                  className={buttonStyle}
                >
                  {savingBlock
                    ? "Salvando..."
                    : "Bloquear período"}
                </button>

              </form>

              {blockError && (
                <p className="mt-4 text-red-600">
                  {blockError}
                </p>
              )}

              {blockMessage && (
                <p className="mt-4 text-[#673016]">
                  {blockMessage}
                </p>
              )}

              <div className="mb-4 mt-8 flex flex-wrap items-center justify-between gap-3">

                <h3 className="text-xl font-semibold text-[#3E2118]">
                  Bloqueios cadastrados
                </h3>

                <button
                  type="button"
                  onClick={carregarBloqueios}
                  disabled={loadingBlocks}
                  className={outlineStyle}
                >
                  <RefreshCw size={17} />
                  Atualizar
                </button>

              </div>

              {loadingBlocks && (
                <p className="text-[#A97765]">
                  Carregando bloqueios...
                </p>
              )}

              {!loadingBlocks &&
                !blockError &&
                blocks.length === 0 && (
                  <p className="text-[#A97765]">
                    Nenhum bloqueio cadastrado.
                  </p>
                )}

              <div className="space-y-3">

                {blocks.map((block) => (
                  <div
                    key={block.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD1BD] p-4"
                  >

                    <div>

                      <p className="font-semibold text-[#673016]">
                        {formatDate(block.starts_at)}
                        {" — "}
                        {formatTime(block.starts_at)}
                        {" até "}
                        {formatDate(block.ends_at)}
                        {" às "}
                        {formatTime(block.ends_at)}
                      </p>

                      {block.reason && (
                        <p className="mt-1 text-sm text-[#A97765]">
                          {block.reason}
                        </p>
                      )}

                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        removerBloqueio(block)
                      }
                      className={dangerStyle}
                    >
                      Desbloquear
                    </button>

                  </div>
                ))}

              </div>

              <p className="mt-6 text-sm text-[#A97765]">
                Atenção: criar um bloqueio não
                cancela agendamentos já confirmados
                nesse período.
              </p>

            </section>
          )}

          {/* FINANCEIRO */}

          {activeTab === "financeiro" && (
            <section>

              <h2 className="text-2xl font-semibold text-[#3E2118]">
                Financeiro
              </h2>

              <p className="mt-3 text-[#A97765]">
                Em breve: faturamento diário e mensal.
              </p>

            </section>
          )}

        </div>

      </div>

    </main>
  );
}

// FORMULÁRIO DE AGENDAMENTO MANUAL

function ManualBooking({ onClose, onSaved }) {

  const [services, setServices] = useState([]);
  const [category, setCategory] = useState("");
  const [serviceId, setServiceId] = useState("");

  const [customName, setCustomName] = useState("");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("60");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [slots, setSlots] = useState([]);

  const [loadingSlots, setLoadingSlots] =
    useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [revision, setRevision] = useState(0);

  const custom = category === "Personalizado";

  const service = services.find(
    (item) =>
      item.id === serviceId &&
      item.category === category
  );

  const minutes = custom
    ? Number(duration)
    : service?.duration_minutes;

  const today = dateKey(new Date());

  // CARREGAR SERVIÇOS

  useEffect(() => {

    let active = true;

    async function loadServices() {

      const { data, error } = await supabase
        .from("services")
        .select(
          "id, name, price, duration_minutes, category"
        )
        .eq("active", true)
        .order("name");

      if (!active) return;

      if (error) {
        setCatalogError(error.message);
      } else {
        setServices(data ?? []);
      }

    }

    loadServices();

    return () => {
      active = false;
    };

  }, []);

  // CONSULTAR HORÁRIOS DISPONÍVEIS

  useEffect(() => {

    let active = true;

    setSlots([]);
    setTime("");
    setLoadingSlots(false);

    if (!date || !minutes) return;

    async function loadSlots() {

      setLoadingSlots(true);

      const { data, error } = await supabase.rpc(
        "get_available_slots",
        {
          p_date: date,
          p_duration_minutes: minutes,
        }
      );

      if (!active) return;

      if (error) {
        setError(error.message);
      } else {
        setSlots(data ?? []);
      }

      setLoadingSlots(false);

    }

    loadSlots();

    return () => {
      active = false;
    };

  }, [
    date,
    minutes,
    serviceId,
    category,
    revision,
  ]);

  // VALIDAÇÃO DO FORMULÁRIO

  const nameValid =
    name.trim().length >= 2 &&
    name.trim().length <= 100;

  const phoneValid = /^\d{10,13}$/.test(phone);

  const customValid =
    customName.trim().length >= 2 &&
    customName.trim().length <= 100 &&
    price !== "" &&
    Number.isFinite(Number(price)) &&
    Number(price) >= 0 &&
    Number(price) <= 100000 &&
    Number(duration) >= 15 &&
    Number(duration) <= 480 &&
    Number(duration) % 15 === 0;

  const ready =
    nameValid &&
    phoneValid &&
    Boolean(date) &&
    Boolean(time) &&
    slots.some((slot) => slot.slot_time === time) &&
    (custom ? customValid : Boolean(service));

  // SALVAR AGENDAMENTO MANUAL

  async function save(event) {

    event.preventDefault();

    if (!ready || saving || loadingSlots) return;

    setSaving(true);
    setError("");

    try {

      const { data, error } = await supabase.rpc(
        "create_admin_booking",
        {
          p_service_id: custom ? null : serviceId,
          p_date: date,
          p_time: time,
          p_client_name: name.trim(),
          p_client_phone: phone,
          p_custom_name: custom
            ? customName.trim()
            : null,
          p_custom_price: custom
            ? Number(price)
            : null,
          p_custom_duration: custom
            ? Number(duration)
            : null,
        }
      );

      if (error) throw error;

      if (!data) {
        throw new Error(
          "Não foi possível confirmar o agendamento."
        );
      }

    } catch (err) {

      setError(
        err.message ||
        "Não foi possível salvar o agendamento."
      );

      setRevision((previous) => previous + 1);
      setSaving(false);

      return;

    }

    await onSaved();

  }

  return (

    <form
      onSubmit={save}
      className="mb-6 space-y-5 rounded-2xl border border-[#EAD1BD] bg-[#F4E5DC] p-5"
    >

      <div>

        <h3 className="text-xl font-semibold text-[#673016]">
          Novo agendamento
        </h3>

        <p className="mt-1 text-sm text-[#A97765]">
          Cadastre manualmente um atendimento.
        </p>

      </div>

      <fieldset
        disabled={saving}
        className="space-y-4 disabled:opacity-60"
      >

        {/* NOME DA CLIENTE */}

        <div>

          <label
            htmlFor="manual-name"
            className="mb-2 block font-medium text-[#3E2118]"
          >
            Nome da cliente
          </label>

          <input
            id="manual-name"
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(event) =>
              setName(event.target.value)
            }
            placeholder="Nome completo"
            className={inputStyle}
          />

        </div>

        {/* WHATSAPP */}

        <div>

          <label
            htmlFor="manual-phone"
            className="mb-2 block font-medium text-[#3E2118]"
          >
            WhatsApp com DDD
          </label>

          <input
            id="manual-phone"
            type="tel"
            required
            inputMode="numeric"
            maxLength={13}
            value={phone}
            onChange={(event) =>
              setPhone(
                event.target.value
                  .replace(/\D/g, "")
                  .slice(0, 13)
              )
            }
            placeholder="47999999999"
            className={inputStyle}
          />

        </div>

        {/* CATEGORIA */}

        <div>

          <label
            htmlFor="manual-category"
            className="mb-2 block font-medium text-[#3E2118]"
          >
            Categoria
          </label>

          <select
            id="manual-category"
            required
            value={category}
            onChange={(event) => {

              setCategory(event.target.value);
              setServiceId("");
              setTime("");
              setSlots([]);
              setError("");

            }}
            className={inputStyle}
          >

            <option value="">
              Selecione uma categoria
            </option>

            {categories.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item === "Personalizado"
                  ? "Serviço personalizado"
                  : item}
              </option>
            ))}

          </select>

        </div>

        {catalogError && (
          <p className="text-sm text-red-700">
            Erro no catálogo: {catalogError}
          </p>
        )}

        {/* SERVIÇO PERSONALIZADO */}

        {custom ? (

          <div className="space-y-4 rounded-xl border border-[#EAD1BD] bg-white p-4">

            <p className="font-semibold text-[#673016]">
              Serviço personalizado
            </p>

            <div>

              <label
                htmlFor="custom-name"
                className="mb-2 block font-medium text-[#3E2118]"
              >
                Nome do procedimento
              </label>

              <input
                id="custom-name"
                type="text"
                required
                maxLength={100}
                value={customName}
                onChange={(event) =>
                  setCustomName(event.target.value)
                }
                placeholder="Ex.: Nail Art especial"
                className={inputStyle}
              />

            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <div>

                <label
                  htmlFor="custom-price"
                  className="mb-2 block font-medium text-[#3E2118]"
                >
                  Valor (R$)
                </label>

                <input
                  id="custom-price"
                  type="number"
                  min="0"
                  max="100000"
                  step="0.01"
                  required
                  value={price}
                  onChange={(event) =>
                    setPrice(event.target.value)
                  }
                  placeholder="150,00"
                  className={inputStyle}
                />

              </div>

              <div>

                <label
                  htmlFor="custom-duration"
                  className="mb-2 block font-medium text-[#3E2118]"
                >
                  Duração
                </label>

                <select
                  id="custom-duration"
                  value={duration}
                  onChange={(event) => {

                    setDuration(event.target.value);
                    setTime("");
                    setSlots([]);
                    setError("");

                  }}
                  className={inputStyle}
                >

                  {Array.from(
                    { length: 32 },
                    (_, index) => (index + 1) * 15
                  ).map((minutes) => (

                    <option
                      key={minutes}
                      value={minutes}
                    >
                      {minutes} minutos
                    </option>

                  ))}

                </select>

              </div>

            </div>

            <p className="text-xs text-[#A97765]">
              Este procedimento será exclusivo deste
              atendimento e não aparecerá no catálogo
              público do Studio Yas.
            </p>

          </div>

        ) : category && (

          /* SERVIÇO DO CATÁLOGO */

          <div>

            <label
              htmlFor="manual-service"
              className="mb-2 block font-medium text-[#3E2118]"
            >
              Procedimento
            </label>

            <select
              id="manual-service"
              required
              value={serviceId}
              onChange={(event) => {

                setServiceId(event.target.value);
                setTime("");
                setSlots([]);
                setError("");

              }}
              className={inputStyle}
            >

              <option value="">
                Selecione um procedimento
              </option>

              {services
                .filter(
                  (item) => item.category === category
                )
                .map((item) => (

                  <option
                    key={item.id}
                    value={item.id}
                  >
                    {item.name}
                    {" — "}
                    {formatPrice(item.price)}
                    {" — "}
                    {item.duration_minutes} min
                  </option>

                ))}

            </select>

          </div>

        )}

        {/* DATA */}

        {(custom || service) && (

          <div>

            <label
              htmlFor="manual-date"
              className="mb-2 block font-medium text-[#3E2118]"
            >
              Data do atendimento
            </label>

            <input
              id="manual-date"
              type="date"
              min={today}
              required
              value={date}
              onChange={(event) => {

                setDate(event.target.value);
                setTime("");
                setSlots([]);
                setError("");

              }}
              className={inputStyle}
            />

          </div>

        )}

        {/* HORÁRIOS DISPONÍVEIS */}

        {date && minutes && (

          <div>

            <p className="mb-3 font-medium text-[#3E2118]">
              Horários disponíveis
            </p>

            {loadingSlots && (
              <p className="text-sm text-[#A97765]">
                Buscando horários disponíveis...
              </p>
            )}

            {!loadingSlots && slots.length === 0 && (
              <p className="text-sm text-[#A97765]">
                Nenhum horário disponível nesta data.
              </p>
            )}

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">

              {slots.map((slot) => (

                <button
                  key={slot.slot_time}
                  type="button"
                  disabled={loadingSlots || saving}
                  onClick={() =>
                    setTime(slot.slot_time)
                  }
                  className={`rounded-xl border px-3 py-3 font-medium transition ${
                    time === slot.slot_time
                      ? "border-[#673016] bg-[#673016] text-white"
                      : "border-[#EAD1BD] bg-white text-[#673016] hover:bg-[#EAD1BD]"
                  }`}
                >
                  {slot.slot_time}
                </button>

              ))}

            </div>

          </div>

        )}

        {/* RESUMO DO ATENDIMENTO */}

        {(custom || service) && (

          <div className="rounded-xl border border-[#EAD1BD] bg-white p-4">

            <h4 className="mb-3 font-semibold text-[#673016]">
              Resumo do atendimento
            </h4>

            <p className="text-sm text-[#3E2118]">
              Cliente: {name || "Não informada"}
            </p>

            <p className="mt-1 text-sm text-[#3E2118]">
              Serviço:{" "}
              {custom
                ? customName || "Personalizado"
                : service?.name}
            </p>

            <p className="mt-1 text-sm text-[#3E2118]">
              Duração: {minutes} minutos
            </p>

            {date && (
              <p className="mt-1 text-sm text-[#3E2118]">
                Data:{" "}
                {formatDate(`${date}T12:00:00-03:00`)}
              </p>
            )}

            {time && (
              <p className="mt-1 text-sm text-[#3E2118]">
                Horário: {time}
              </p>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-[#EAD1BD] pt-4">

              <span className="font-medium text-[#673016]">
                Valor do atendimento
              </span>

              <span className="text-2xl font-semibold text-[#673016]">
                {formatPrice(
                  custom
                    ? price === ""
                      ? null
                      : Number(price)
                    : service?.price
                )}
              </span>

            </div>

          </div>

        )}

      </fieldset>

      {/* ERROS */}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {/* BOTÕES */}

      <div className="flex flex-wrap gap-3">

        <button
          type="submit"
          disabled={
            !ready ||
            saving ||
            loadingSlots
          }
          className={buttonStyle}
        >
          {saving
            ? "Salvando..."
            : "Salvar agendamento"}
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          className={outlineStyle}
        >
          Fechar
        </button>

      </div>

    </form>

  );

}
