
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

import {
  loginAPI,
  getCurrentUser,
  logoutAPI,
  getToken,
  apiRequest,
} from "./services/api";

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

function getList(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function formatDate(date) {
  if (!date) return "-";

  const [year, month, day] = date.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function formatStatus(status) {
  const statuses = {
    ABERTO: "Aberto",
    EM_ANALISE: "Em análise",
    "EM ANÁLISE": "Em análise",
    "EM ANDAMENTO": "Em andamento",
    CONCLUIDO: "Concluído",
    CONCLUÍDO: "Concluído",
  };

  return statuses[String(status || "").toUpperCase()] || status;
}

function formatPriority(priority) {
  const priorities = {
    ALTA: "Alta",
    NORMAL: "Normal",
    BAIXA: "Baixa",
  };

  return priorities[String(priority || "").toUpperCase()] || priority;
}

function getProfileName(profile) {
  if (profile && typeof profile === "object") {
    return String(profile.nome || "").trim().toLowerCase();
  }

  return String(profile || "").trim().toLowerCase();
}

// ============================================
// APLICAÇÃO PRINCIPAL
// ============================================

function App() {
  const [p, setP] = useState("dashboard");
  const [services, setServices] = useState([]);
  const [login, setLogin] = useState(!getToken());
  const [user, setUser] = useState(null);
  const [sel, setSel] = useState(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);

  const [loadingServices, setLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState("");

  const [clientsData, setClientsData] = useState([]);
  const [categoriesData, setCategoriesData] = useState([]);
  const [techniciansData, setTechniciansData] = useState([]);
  const [usersData, setUsersData] = useState([]);
  const [profilesData, setProfilesData] = useState([]);

  const [refreshServices, setRefreshServices] = useState(0);

  const canCreate = ["admin", "atendente"].includes(
    getProfileName(user?.perfil)
  );

  function notify(message) {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  }

  function nav(page) {
    if (page === "new" && !canCreate) {
      notify("Seu perfil não tem permissão para cadastrar serviços.");
      return;
    }

    // Não limpa o serviço selecionado ao abrir seus detalhes.
    if (page !== "detail") {
      setSel(null);
    }

    setP(page);
  }

  // ============================================
  // RECUPERAR SESSÃO
  // ============================================

  useEffect(() => {
    async function restoreSession() {
      if (!getToken()) {
        setLoading(false);
        return;
      }

      try {
        const usuario = await getCurrentUser();

        setUser(usuario);
        setLogin(false);
      } catch {
        await logoutAPI();
        setUser(null);
        setLogin(true);
      } finally {
        setLoading(false);
      }
    }

    restoreSession();
  }, []);

  // ============================================
  // CARREGAR DADOS DO DJANGO
  // ============================================

  useEffect(() => {
    if (login) return;

    let active = true;

    async function loadServices() {
      try {
        setLoadingServices(true);
        setServicesError("");

        const [
          servicesResponse,
          clientsResponse,
          categoriesResponse,
          usersResponse,
          profilesResponse,
        ] = await Promise.all([
          apiRequest("servicos/"),
          apiRequest("clientes/"),
          apiRequest("categorias/"),
          apiRequest("usuarios/"),
          apiRequest("perfis/"),
        ]);

        if (!active) return;

        const servicesList = getList(servicesResponse);
        const clientsList = getList(clientsResponse);
        const categoriesList = getList(categoriesResponse);
        const usersList = getList(usersResponse);
        const profilesList = getList(profilesResponse);

        setClientsData(clientsList);
        setCategoriesData(categoriesList);
        setUsersData(usersList);
        setProfilesData(profilesList);

        // Identifica os técnicos pelo perfil cadastrado.
        const profilesMap = new Map(
          profilesList.map((profile) => [
            String(profile.id),
            getProfileName(profile.nome),
          ])
        );

        const technicians = usersList.filter((item) => {
          const profileId =
            item.perfil && typeof item.perfil === "object"
              ? item.perfil.id
              : item.perfil;

          return profilesMap.get(String(profileId)) === "tecnico";
        });

        setTechniciansData(technicians);

        // Mapas para converter IDs em nomes.
        const clientsMap = new Map(
          clientsList.map((item) => [
            String(item.id),
            item.nome,
          ])
        );

        const categoriesMap = new Map(
          categoriesList.map((item) => [
            String(item.id),
            item.nome,
          ])
        );

        const usersMap = new Map(
          usersList.map((item) => [
            String(item.id),
            item.nome,
          ])
        );

        const getRelationName = (relation, map) => {
          if (relation && typeof relation === "object") {
            return relation.nome || relation.name || "-";
          }

          if (relation === null || relation === undefined) {
            return "-";
          }

          return map.get(String(relation)) || "-";
        };

        // Converte os serviços para o formato utilizado pela interface.
        const formattedServices = servicesList.map((item) => ({
          id: `SV-${String(item.id).padStart(3, "0")}`,
          databaseId: item.id,
          title: item.titulo || item.nome || "Serviço sem título",
          description: item.descricao || "",
          client: getRelationName(item.cliente, clientsMap),
          category: getRelationName(item.categoria, categoriesMap),
          priority: formatPriority(item.prioridade),
          responsible: getRelationName(item.tecnico, usersMap),
          status: formatStatus(item.status),
          date: formatDate(item.data_abertura),
        }));

        setServices(formattedServices);
      } catch (error) {
        if (active) {
          setServicesError(
            error.message || "Não foi possível carregar os dados."
          );
        }
      } finally {
        if (active) {
          setLoadingServices(false);
        }
      }
    }

    loadServices();

    return () => {
      active = false;
    };
  }, [login, refreshServices]);

  // ============================================
  // AUTENTICAÇÃO
  // ============================================

  async function handleLogin(email, senha) {
    const usuario = await loginAPI(email, senha);

    setUser(usuario);
    setLogin(false);
    setP("dashboard");
  }

  async function handleLogout() {
    await logoutAPI();

    setUser(null);
    setLogin(true);
    setP("dashboard");
    setServices([]);
  }

  // ============================================
  // CADASTRAR SERVIÇO NA API
  // ============================================

  async function handleCreateService(serviceData) {
    await apiRequest("servicos/", {
      method: "POST",
      body: JSON.stringify(serviceData),
    });

    setRefreshServices((value) => value + 1);

    notify("Serviço cadastrado com sucesso!");
    nav("services");
  }

  // ============================================
  // ESTADOS DE CARREGAMENTO E LOGIN
  // ============================================

  if (loading) {
    return <div className="login">Carregando...</div>;
  }

  if (login) {
    return <Login onLogin={handleLogin} />;
  }

  // ============================================
  // INTERFACE PRINCIPAL
  // ============================================

  return (
    <div className="app">
      <Sidebar
        p={p}
        nav={nav}
        logout={handleLogout}
        user={user}
      />

      <main>
        <Header
          p={p}
          nav={nav}
          canCreate={canCreate}
        />

        <div className="content">
          {p === "dashboard" && (
            <Dashboard
              s={services}
              nav={nav}
              user={user}
            />
          )}

          {p === "services" && (
            <Services
              s={services}
              nav={nav}
              loading={loadingServices}
              error={servicesError}
              canCreate={canCreate}
              select={(service) => {
                setSel(service);
                nav("detail");
              }}
            />
          )}

          {p === "new" && canCreate && (
            <New
              clients={clientsData}
              categories={categoriesData}
              technicians={techniciansData}
              user={user}
              onCreate={handleCreateService}
              nav={nav}
            />
          )}

          {p === "clients" && (
            <Clients clients={clientsData} />
          )}

          {p === "categories" && (
            <Categories categories={categoriesData} />
          )}

          {p === "users" && (
            <Users
              users={usersData}
              profiles={profilesData}
            />
          )}

          {p === "detail" && (
            <Detail s={sel} nav={nav} />
          )}
        </div>
      </main>

      {toast && <div className="toast">✓ {toast}</div>}
    </div>
  );
}

// ============================================
// LOGIN
// ============================================

function Login({ onLogin }) {
  const [e, setE] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErr("");

    if (!e || !pw) {
      setErr("Preencha e-mail e senha.");
      return;
    }

    try {
      setSending(true);
      await onLogin(e, pw);
    } catch (error) {
      setErr(error.message || "Não foi possível entrar.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="login">
      <form className="loginbox" onSubmit={handleSubmit}>
        <Brand />

        <h1>Bem-vindo de volta</h1>
        <p>Acesse sua conta para continuar.</p>

        <label>
          E-mail
          <input
            type="email"
            value={e}
            onChange={(event) => setE(event.target.value)}
            placeholder="seu@email.com"
            required
          />
        </label>

        <label>
          Senha
          <input
            type="password"
            value={pw}
            onChange={(event) => setPw(event.target.value)}
            placeholder="Sua senha"
            required
          />
        </label>

        {err && <div className="error">{err}</div>}

        <button
          className="primary wide"
          type="submit"
          disabled={sending}
        >
          {sending ? "Entrando..." : "Entrar"}
        </button>

        <div className="flow">
          Registro → Atribuição → Execução → Conclusão
        </div>
      </form>
    </div>
  );
}

// ============================================
// IDENTIDADE VISUAL
// ============================================

function Brand() {
  return (
    <div className="brand">
      <img
        src="/src/assets/sflogo.png"
        alt="ServiceFlow"
        style={{
          width: "30px",
          height: "30px",
          objectFit: "contain",
        }}
      />

      <div>
        <b>ServiceFlow</b>
        <small>Gerenciamento</small>
      </div>
    </div>
  );
}

// ============================================
// MENU LATERAL
// ============================================

function Sidebar({ p, nav, logout, user }) {
  const menu = [
    ["dashboard", "Dashboard", "⌂"],
    ["services", "Serviços", "▤"],
    ["clients", "Clientes", "♙"],
    ["categories", "Categorias", "◈"],
    ["users", "Usuários", "♙"],
  ];

  return (
    <aside>
      <Brand />

      <em>MENU PRINCIPAL</em>

      {menu.map((item) => (
        <button
          className={`nav ${p === item[0] ? "active" : ""}`}
          onClick={() => nav(item[0])}
          key={item[0]}
        >
          <i>{item[2]}</i>
          {item[1]}
        </button>
      ))}

      <div className="sidebottom">
        <div className="mini">
          <Avatar
            t={user?.nome
              ?.split(" ")
              .map((x) => x[0])
              .join("")
              .slice(0, 2)}
          />

          <div>
            <b>{user?.nome}</b>
            <small>{user?.perfil}</small>
          </div>
        </div>

        <button className="nav" onClick={logout}>
          ↪ Sair
        </button>
      </div>
    </aside>
  );
}

// ============================================
// CABEÇALHO
// ============================================

function Header({ p, nav, canCreate }) {
  const titles = {
    dashboard: [
      "Dashboard",
      "Visão geral dos serviços e indicadores.",
    ],
    services: [
      "Serviços",
      "Acompanhe e gerencie todas as solicitações.",
    ],
    new: [
      "Novo serviço",
      "Registre uma nova solicitação.",
    ],
    clients: [
      "Clientes",
      "Consulte os clientes cadastrados.",
    ],
    categories: [
      "Categorias",
      "Organize os serviços por categoria.",
    ],
    users: [
      "Usuários",
      "Consulte os usuários do sistema.",
    ],
    detail: [
      "Detalhes do serviço",
      "Visualize informações e histórico.",
    ],
  };

  const t = titles[p] || [];

  return (
    <header>
      <div>
        <h1>{t[0]}</h1>
        <p>{t[1]}</p>
      </div>

      {canCreate && !["new", "detail"].includes(p) && (
        <button
          className="primary"
          onClick={() => nav("new")}
        >
          ＋ Novo serviço
        </button>
      )}
    </header>
  );
}

// ============================================
// AVATAR
// ============================================

function Avatar({ t }) {
  return <span className="avatar">{t || "?"}</span>;
}

// ============================================
// DASHBOARD
// ============================================

function Dashboard({ s, nav, user }) {
  const c = {
    total: s.length,
    open: s.filter((x) => x.status === "Aberto").length,
    run: s.filter((x) => x.status === "Em andamento").length,
    done: s.filter((x) => x.status === "Concluído").length,
  };

  const kpis = [
    ["Total de serviços", c.total, "Registrados no sistema", "▤"],
    ["Abertos", c.open, "Aguardando atendimento", "◷"],
    ["Em andamento", c.run, "Sendo executados", "↻"],
    ["Concluídos", c.done, "Finalizados", "✓"],
  ];

  return (
    <>
      <div className="welcome">
        <div>
          <small>VISÃO GERAL</small>
          <h2>Olá, {user?.nome || "usuário"}!</h2>
          <p>
            Veja o que está acontecendo com seus serviços hoje.
          </p>
        </div>

        <button
          className="secondary"
          onClick={() => nav("services")}
        >
          Ver serviços
        </button>
      </div>

      <div className="kpis">
        {kpis.map((item) => (
          <div className="kpi" key={item[0]}>
            <strong>{item[3]}</strong>

            <div>
              <small>{item[0]}</small>
              <b>{item[1]}</b>
              <p>{item[2]}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="cols">
        <Panel
          title="Serviços por categoria"
          sub="Distribuição das solicitações"
        >
          <Bars s={s} />
        </Panel>

        <Panel
          title="Serviços por técnico"
          sub="Distribuição atual"
        >
          <Tech s={s} />
        </Panel>
      </div>

      <Panel
        title="Serviços recentes"
        sub="Últimas solicitações registradas"
        action={
          <button
            className="link"
            onClick={() => nav("services")}
          >
            Ver todos →
          </button>
        }
      >
        <Table
          s={s.slice(0, 4)}
          select={() => nav("services")}
        />
      </Panel>
    </>
  );
}

// ============================================
// PAINEL REUTILIZÁVEL
// ============================================

function Panel({ title, sub, action, children }) {
  return (
    <div className="panel">
      <div className="panelhead">
        <div>
          <h3>{title}</h3>
          <p>{sub}</p>
        </div>

        {action}
      </div>

      {children}
    </div>
  );
}

// ============================================
// GRÁFICO DE CATEGORIAS
// ============================================

function Bars({ s }) {
  const categories = [
    "Hardware",
    "Rede",
    "Software",
    "Acesso",
    "Manutenção",
  ];

  return (
    <div className="bars">
      {categories.map((category) => {
        const count = s.filter(
          (item) => item.category === category
        ).length;

        const width = Math.max(
          8,
          (count / (s.length || 1)) * 100
        );

        return (
          <div key={category}>
            <span>{category}</span>

            <div>
              <i style={{ width: `${width}%` }} />
            </div>

            <b>{count}</b>
          </div>
        );
      })}
    </div>
  );
}

// ============================================
// SERVIÇOS POR TÉCNICO
// ============================================

function Tech({ s }) {
  const technicians = [
    ...new Set(
      s.map((item) => item.responsible).filter((name) => name !== "-")
    ),
  ];

  return (
    <div>
      {technicians.length === 0 && (
        <p>Nenhum técnico associado aos serviços.</p>
      )}

      {technicians.map((name) => {
        const count = s.filter(
          (item) => item.responsible === name
        ).length;

        return (
          <div className="tech" key={name}>
            <Avatar
              t={name
                .split(" ")
                .map((x) => x[0])
                .join("")}
            />

            <div>
              <b>{name}</b>
              <small>{count} serviços</small>
            </div>

            <strong>{count}</strong>
          </div>
        );
      })}
    </div>
  );
}

// ============================================
// LISTAGEM DE SERVIÇOS
// ============================================

function Services({
  s,
  nav,
  select,
  loading,
  error,
  canCreate,
}) {
  const [q, setQ] = useState("");
  const [st, setSt] = useState("Todos");
  const [pr, setPr] = useState("Todas");

  const filtered = s.filter(
    (item) =>
      (
        item.title +
        item.client +
        item.category +
        item.responsible
      )
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (st === "Todos" || item.status === st) &&
      (pr === "Todas" || item.priority === pr)
  );

  return (
    <>
      <div className="panel filters">
        <input
          placeholder="⌕  Buscar serviço..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        <select
          value={st}
          onChange={(e) => setSt(e.target.value)}
        >
          <option>Todos</option>
          <option>Aberto</option>
          <option>Em análise</option>
          <option>Em andamento</option>
          <option>Concluído</option>
        </select>

        <select
          value={pr}
          onChange={(e) => setPr(e.target.value)}
        >
          <option>Todas</option>
          <option>Alta</option>
          <option>Normal</option>
          <option>Baixa</option>
        </select>
      </div>

      <Panel
        title="Todos os serviços"
        sub={`${filtered.length} registros encontrados`}
        action={
          canCreate && (
            <button
              className="primary"
              onClick={() => nav("new")}
            >
              ＋ Novo serviço
            </button>
          )
        }
      >
        {loading && <p>Carregando serviços...</p>}

        {error && <p className="error">{error}</p>}

        {!loading && !error && filtered.length === 0 && (
          <p>Nenhum serviço cadastrado.</p>
        )}

        {!loading && !error && filtered.length > 0 && (
          <Table s={filtered} select={select} />
        )}
      </Panel>
    </>
  );
}

// ============================================
// TABELA
// ============================================

function Table({ s, select }) {
  return (
    <div className="table">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Serviço</th>
            <th>Cliente</th>
            <th>Categoria</th>
            <th>Prioridade</th>
            <th>Responsável</th>
            <th>Status</th>
            <th>Abertura</th>
          </tr>
        </thead>

        <tbody>
          {s.map((item) => (
            <tr
              key={item.id}
              onClick={() => select?.(item)}
            >
              <td className="id">{item.id}</td>
              <td><b>{item.title}</b></td>
              <td>{item.client}</td>
              <td>{item.category}</td>
              <td><P x={item.priority} /></td>
              <td>{item.responsible}</td>
              <td><S x={item.status} /></td>
              <td>{item.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============================================
// INDICADORES DE PRIORIDADE E STATUS
// ============================================

function P({ x }) {
  return (
    <span className={`pill ${String(x).toLowerCase()}`}>
      {x}
    </span>
  );
}

function S({ x }) {
  return (
    <span
      className={`status ${String(x)
        .replaceAll(" ", "-")
        .toLowerCase()}`}
    >
      {x}
    </span>
  );
}

// ============================================
// NOVO SERVIÇO - INTEGRAÇÃO COM A API
// ============================================

function New({
  clients,
  categories,
  technicians,
  user,
  onCreate,
  nav,
}) {
  const [f, setF] = useState({
    title: "",
    description: "",
    client: "",
    category: "",
    priority: "Normal",
    responsible: "",
  });

  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  function updateField(key, value) {
    setF((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (
      !f.title.trim() ||
      !f.description.trim() ||
      !f.client ||
      !f.category ||
      !f.responsible
    ) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }

    const serviceData = {
      titulo: f.title.trim(),
      descricao: f.description.trim(),
      cliente: Number(f.client),
      categoria: Number(f.category),
      prioridade: f.priority,
      status: "ABERTO",
      tecnico: Number(f.responsible),
    };

    // Para administradores, informa quem criou o serviço.
    // Para atendentes, o backend define automaticamente.
    if (getProfileName(user?.perfil) === "admin") {
      serviceData.criado_por = user.id;
    }

    try {
      setSending(true);

      await onCreate(serviceData);
    } catch (err) {
      setError(
        err.message || "Não foi possível cadastrar o serviço."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      className="panel form"
      onSubmit={handleSubmit}
    >
      <div className="formgrid">
        <label>
          Título
          <input
            value={f.title}
            onChange={(e) => updateField("title", e.target.value)}
            placeholder="Ex.: Computador não liga"
            required
          />
        </label>

        <label>
          Cliente
          <select
            value={f.client}
            onChange={(e) => updateField("client", e.target.value)}
            required
          >
            <option value="">Selecione um cliente</option>

            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.nome}
              </option>
            ))}
          </select>
        </label>

        <label className="full">
          Descrição
          <textarea
            value={f.description}
            onChange={(e) =>
              updateField("description", e.target.value)
            }
            placeholder="Descreva a solicitação..."
            required
          />
        </label>

        <label>
          Categoria
          <select
            value={f.category}
            onChange={(e) => updateField("category", e.target.value)}
            required
          >
            <option value="">Selecione uma categoria</option>

            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.nome}
              </option>
            ))}
          </select>
        </label>

        <label>
          Prioridade
          <select
            value={f.priority}
            onChange={(e) => updateField("priority", e.target.value)}
          >
            {["Baixa", "Normal", "Alta"].map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </label>

        <label>
          Técnico responsável
          <select
            value={f.responsible}
            onChange={(e) =>
              updateField("responsible", e.target.value)
            }
            required
          >
            <option value="">Selecione um técnico</option>

            {technicians.map((technician) => (
              <option key={technician.id} value={technician.id}>
                {technician.nome}
              </option>
            ))}
          </select>
        </label>

        <label>
          Status
          <select value="ABERTO" disabled>
            <option value="ABERTO">Aberto</option>
          </select>
        </label>
      </div>

      {clients.length === 0 && (
        <p className="error">
          Nenhum cliente disponível para seleção.
        </p>
      )}

      {categories.length === 0 && (
        <p className="error">
          Nenhuma categoria disponível para seleção.
        </p>
      )}

      {technicians.length === 0 && (
        <p className="error">
          Nenhum técnico cadastrado para atribuição.
        </p>
      )}

      {error && <div className="error">{error}</div>}

      <div className="actions">
        <button
          type="button"
          className="secondary"
          onClick={() => nav("services")}
          disabled={sending}
        >
          Cancelar
        </button>

        <button
          type="submit"
          className="primary"
          disabled={
            sending ||
            clients.length === 0 ||
            categories.length === 0 ||
            technicians.length === 0
          }
        >
          {sending ? "Salvando..." : "Criar serviço"}
        </button>
      </div>
    </form>
  );
}

// ============================================
// DETALHES DO SERVIÇO
// ============================================

function Detail({ s, nav }) {
  if (!s) {
    return (
      <Panel title="Serviço">
        Selecione um serviço.
      </Panel>
    );
  }

  return (
    <>
      <button
        className="back"
        onClick={() => nav("services")}
      >
        ← Voltar
      </button>

      <div className="cols">
        <Panel title={s.title} sub={s.id}>
          <p className="desc">
            {s.description || "Solicitação registrada no sistema."}
          </p>

          <div className="details">
            <span>
              Cliente
              <b>{s.client}</b>
            </span>

            <span>
              Categoria
              <b>{s.category}</b>
            </span>

            <span>
              Prioridade
              <b>{s.priority}</b>
            </span>

            <span>
              Responsável
              <b>{s.responsible}</b>
            </span>

            <span>
              Status
              <b>{s.status}</b>
            </span>

            <span>
              Abertura
              <b>{s.date}</b>
            </span>
          </div>
        </Panel>

        <Panel
          title="Histórico"
          sub="Movimentações do serviço"
        >
          <div className="timeline">
            <b>Serviço criado</b>
            <small>{s.date}</small>

            <b>Responsável atribuído</b>
            <small>{s.responsible}</small>

            <b>Status atual: {s.status}</b>
          </div>
        </Panel>
      </div>
    </>
  );
}

// ============================================
// CLIENTES - DADOS DA API
// ============================================

function Clients({ clients }) {
  return (
    <Panel
      title="Clientes"
      sub={`${clients.length} clientes cadastrados no sistema.`}
    >
      {clients.length === 0 ? (
        <p>Nenhum cliente cadastrado.</p>
      ) : (
        <div className="cards">
          {clients.map((client) => (
            <div key={client.id}>
              <Avatar
                t={client.nome
                  ?.split(" ")
                  .map((x) => x[0])
                  .join("")}
              />

              <h3>{client.nome}</h3>
              <p>{client.email || "E-mail não informado"}</p>
              <small>{client.telefone || "Telefone não informado"}</small>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// ============================================
// CATEGORIAS - DADOS DA API
// ============================================

function Categories({ categories }) {
  return (
    <Panel
      title="Categorias"
      sub={`${categories.length} categorias cadastradas.`}
    >
      {categories.length === 0 ? (
        <p>Nenhuma categoria cadastrada.</p>
      ) : (
        <div className="cards">
          {categories.map((category) => (
            <div key={category.id}>
              <b>{category.nome}</b>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// ============================================
// USUÁRIOS - DADOS DA API
// ============================================

function Users({ users, profiles }) {
  const profilesMap = new Map(
    profiles.map((profile) => [
      String(profile.id),
      profile.nome,
    ])
  );

  return (
    <Panel
      title="Usuários"
      sub={`${users.length} usuários cadastrados no sistema.`}
    >
      {users.length === 0 ? (
        <p>Nenhum usuário cadastrado.</p>
      ) : (
        <div className="users">
          {users.map((item) => {
            const profileId =
              item.perfil && typeof item.perfil === "object"
                ? item.perfil.id
                : item.perfil;

            const profileName =
              item.perfil && typeof item.perfil === "object"
                ? item.perfil.nome
                : profilesMap.get(String(profileId)) || "Sem perfil";

            return (
              <div key={item.id}>
                <Avatar
                  t={item.nome
                    ?.split(" ")
                    .map((x) => x[0])
                    .join("")}
                />

                <div>
                  <b>{item.nome}</b>
                  <small>{profileName}</small>
                </div>

                <span>Ativo</span>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

// ============================================
// INICIALIZAÇÃO
// ============================================

createRoot(document.getElementById("root")).render(<App />);