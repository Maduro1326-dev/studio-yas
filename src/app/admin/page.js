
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

function localDateTime(date, time) {
  return new Date(
    `${date}T${time}:00-03:00`
  ).toISOString();
}

function nextDate(date) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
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
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(value));

  const year = parts.find(
    (part) => part.type === "year"
  ).value;

  const month = parts.find(
    (part) => part.type === "month"
  ).value;

  return `${year}-${month}`;
}

function whatsappNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");

  if (
    digits.startsWith("55") &&
    digits.length >= 12
  ) {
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
  const [agendaLimpa, setAgendaLimpa] = useState(false);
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
  const [endTime, setEndTime] = useState("18:00");
  const [reason, setReason] = useState("");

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

  async function handleLogout() {
    await supabase.auth.signOut();

    setAppointments([]);
    setBlocks([]);
    setIsAdmin(false);
    setActiveTab("agenda");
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
                price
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

  // LIMPAR AGENDA SEM EXCLUIR

  function limparAgenda() {
    setAgendaLimpa(true);

    setAgendaMessage(
      "Agenda limpa! Os registros anteriores continuam disponíveis no histórico."
    );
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
      `https://studio-yas.pages.dev/remarcar?token=${encodeURIComponent(token)}`;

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

https://studio-yas.pages.dev/agendar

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

  // SEPARAÇÃO DA AGENDA E HISTÓRICO

  const agora = Date.now();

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

  const agendamentosVisiveis = agendaLimpa
    ? appointments.filter(
        (appointment) =>
          appointment.status !== "cancelled" &&
          new Date(appointment.ends_at).getTime() >= agora
      )
    : appointments;

  const ocultados =
    appointments.length - agendamentosVisiveis.length;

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
          <h3 className="text-lg font-semibold text-[#673016]">
            {appointment.client_name}
          </h3>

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

        <p className="mt-3 text-[#3E2118]">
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

        <p className="mt-1 text-[#3E2118]">
          Horário: {formatTime(appointment.starts_at)}
          {" às "}
          {formatTime(appointment.ends_at)}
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

                <div className="flex flex-wrap gap-2">

                  <button
                    type="button"
                    onClick={limparAgenda}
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
              </div>

              {agendaMessage && (
                <p className="mb-4 rounded-xl bg-[#F4E5DC] p-3 text-sm text-[#673016]">
                  {agendaMessage}
                </p>
              )}

              {agendaLimpa && (
                <p className="mb-5 text-sm text-[#A97765]">
                  {ocultados} registro(s) ocultado(s).
                  Nenhum agendamento foi apagado.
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
                  <p className="text-[#A97765]">
                    Nenhum agendamento para exibir.
                  </p>
                )}

              <div className="space-y-4">
                {agendamentosVisiveis.map(
                  (appointment) =>
                    renderAppointment(
                      appointment,
                      true
                    )
                )}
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
                A exclusão é permanente e não remove
                agendamentos ativos.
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
