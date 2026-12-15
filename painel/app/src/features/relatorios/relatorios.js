// =====================================================================
// Relatórios de Entrega
//
// - Cada modelo é só uma lista de seções e campos (veja MODELOS).
//   Para criar um modelo novo, acrescente um item em MODELOS.
// - Os exemplos são fictícios de propósito: não coloque dados reais de clientes aqui.
// - Nada é salvo no navegador (há senha de PPPoE no formulário).
//
// Organização deste arquivo:
//   1. Constantes e variáveis
//   2. Funções dos modelos (montam os campos de MODELOS)
//   3. Funções de regra (sem acesso à tela)
//   4. Funções da tela (DOM)
//   5. Eventos
//   6. Início
// =====================================================================

// ---------------------------------------------------------------------
// 1. CONSTANTES E VARIÁVEIS
// ---------------------------------------------------------------------

const DNS = "189.45.192.3, 177.200.200.20";

const IPV4 = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/;

// Rótulo do texto do Assyst (sem acento, minúsculo) → id do campo do formulário.
const ROTULOS = {
  protocolo: "protocolo",
  "nome do cliente": "nome",
  "designacao/codigo do circuito": "circuito",
  "data de ativacao": "ativacao",
  plano: "plano",
  tecnologia: "tecnologia",
  "tipo de acesso": "tipoAcesso",
  ip: "ip",
  gw: "gw",
  mask: "mask",
  dns: "dns",
  interface: "interface",
  endereco: "endereco",
  equipamento: "equipamento",
  sn: "sn",
  mac: "mac",
};

// Modelos de relatório: cada um é uma lista de seções, e cada seção uma lista de campos.
const MODELOS = {
  interconexao: {
    nome: "Interconexão",
    secoes: [
      cabecalho({ tipoAcesso: "Interconexão" }),
      {
        titulo: "Concentrador",
        campos: [
          novoCampo("concentrador", "Concentrador"),
          novoCampo("ifUnifique", "Interface Unifique", { ex: "Ether6" }),
          novoCampo("vlanConc", "Vlan", { valor: "N/A" }),
        ],
      },
      {
        titulo: "Filial",
        campos: [
          ...local({ rotulo: "Endereço da Filial" }).campos,
          novoCampo("interface", "Interface", { ex: "Ether5" }),
          novoCampo("vlan", "Vlan", { valor: "N/A" }),
        ],
      },
    ],
  },
  ailos: {
    nome: "Ailos",
    secoes: [
      {
        titulo: "Dados do cliente",
        campos: [
          novoCampo("protocolo", "Protocolo"),
          novoCampo("pac", "PAC"),
          novoCampo("endereco", "Endereço", { largo: true }),
        ],
      },
      linkAilos("bl", "Banda Larga 200M", 2, "IP"),
      linkAilos("sd", "Dedicado 25M (SDWAN)", 3, "IP usado na regra"),
      linkAilos("cam", "Dedicado 25M (Cameras)", 20, "IP usado na regra"),
    ],
  },
  claroBandaLarga: {
    nome: "Claro – Banda Larga (PPPoE)",
    secoes: [
      cabecalho({ nome: "CLARO S.A.", tipoAcesso: "Banda Larga" }),
      {
        titulo: "Acesso PPPoE",
        campos: [
          novoCampo("ipf", "IPF", { ip: true }),
          novoCampo("pppoe", "PPPoE"),
          novoCampo("senha", "Senha"),
          novoCampo("vlan", "Vlan"),
        ],
      },
      local({ mac: false }),
    ],
  },
  claroDedicado: {
    nome: "Claro – Dedicado (IPv4 + IPv6)",
    secoes: [
      cabecalho({ nome: "CLARO S.A.", tipoAcesso: "Dedicado" }),
      {
        titulo: "IPv4",
        campos: [
          novoCampo("ip", "IP", { ip: true }),
          novoCampo("gw", "GW", { ip: true }),
          novoCampo("mask", "MASK", { valor: "255.255.255.252" }),
        ],
      },
      {
        titulo: "IPv6",
        campos: [
          novoCampo("ptp", "PTP", { ex: "2001:db8::2/112" }),
          novoCampo("bloco", "Bloco", { ex: "2001:db8:100::/48" }),
        ],
      },
      {
        titulo: "Liberação",
        campos: [
          novoCampo("porta", "Porta liberada no equipamento", {
            valor: "ether5",
            frase: v => `Liberado na ${v} de nosso equipamento`,
          }),
        ],
      },
      local(),
    ],
  },
  bandaLarga: {
    nome: "Banda Larga (padrão)",
    secoes: [
      cabecalho({ tipoAcesso: "Banda Larga" }),
      {
        titulo: "Rede local",
        campos: [
          novoCampo("ips", "IPs", { valor: "192.168.2.100-192.168.2.200" }),
          novoCampo("gw", "GW", { valor: "192.168.2.1", ip: true }),
          novoCampo("mask", "MASK", { valor: "255.255.255.0" }),
        ],
      },
      local(),
    ],
  },
  dedicado: {
    nome: "Dedicado (padrão)",
    secoes: [
      cabecalho({ tipoAcesso: "Dedicado" }),
      {
        titulo: "Endereçamento",
        campos: [
          novoCampo("ip", "IP", { ip: true }),
          novoCampo("gw", "GW", { ip: true }),
          novoCampo("mask", "Mask", { valor: "255.255.255.252" }),
          novoCampo("dns", "DNS", { valor: "189.45.192.3 / 177.200.200.20" }),
          novoCampo("interface", "Interface", { valor: "Eth5" }),
        ],
      },
      local(),
    ],
  },
};

// Ordem dos modelos na lista. Os que não estão aqui vêm depois, na ordem de MODELOS.
const ORDEM_MODELOS = ["dedicado", "interconexao", "bandaLarga"];

// Caixa de texto da importação do Assyst.
let caixa;

// No modo "arquivo", o formulário só aparece depois da importação.
let importado = false;

// ---------------------------------------------------------------------
// 2. FUNÇÕES DOS MODELOS
// ---------------------------------------------------------------------

// Data de hoje no formato do campo de data (AAAA-MM-DD), pelo relógio local do computador.
function hojeISO() {
  const d = new Date();
  const dois = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

// Cria um campo do formulário. `extra` pode ter: valor, ex, tipo, largo, ip, mac, maiusculo, frase, hoje (data de hoje como valor inicial).
function novoCampo(id, rotulo, extra = {}) {
  return { id, rotulo, ...extra };
}

// Seção "Dados do cliente", igual em quase todos os modelos.
function cabecalho({ nome = "", tipoAcesso }) {
  return {
    titulo: "Dados do cliente",
    campos: [
      novoCampo("protocolo", "Protocolo"),
      novoCampo("nome", "Nome do cliente", { valor: nome }),
      novoCampo("circuito", "Designação/Código do Circuito"),
      novoCampo("ativacao", "Data de ativação", { tipo: "date", hoje: true }),
      novoCampo("plano", "Plano", { ex: "Uni Dedicado 100 Mega" }),
      novoCampo("tecnologia", "Tecnologia", { valor: "GPON" }),
      novoCampo("tipoAcesso", "Tipo de acesso", { valor: tipoAcesso }),
    ],
  };
}

// Seção "Local e equipamento".
function local({ mac = true, rotulo = "Endereço" } = {}) {
  return {
    titulo: "Local e equipamento",
    campos: [
      novoCampo("endereco", rotulo, {
        largo: true,
        ex: "Cidade, UF, Rua, número, bairro, CEP",
      }),
      novoCampo("equipamento", "Equipamento", { ex: "Routerboard Mikrotik 750GR3" }),
      novoCampo("sn", "SN", { maiusculo: true }),
      ...(mac ? [novoCampo("mac", "MAC", { mac: true, ex: "AA:BB:CC:DD:EE:FF" })] : []),
    ],
  };
}

// Seção opcional de um link do modelo Ailos (o prefixo separa os ids de cada link).
function linkAilos(prefixo, titulo, rede, rotuloIp) {
  return {
    titulo,
    opcional: prefixo,
    tituloEditavel: true,
    campos: [
      novoCampo(prefixo + "ip", "IP", { ex: rotuloIp }),
      novoCampo(prefixo + "gw", "Gw", { valor: `192.168.${rede}.1/24` }),
      novoCampo(prefixo + "dmz", "DMZ", { valor: `192.168.${rede}.2` }),
      novoCampo(prefixo + "dns", "DNS", { valor: DNS }),
      novoCampo(prefixo + "if", "Interface", { ex: "ether3" }),
      novoCampo(prefixo + "circ", "Código do Circuito"),
    ],
  };
}

// ---------------------------------------------------------------------
// 3. FUNÇÕES DE REGRA (sem acesso à tela)
// ---------------------------------------------------------------------

// Ajusta o texto digitado conforme o tipo do campo (data, maiúsculas, MAC).
function formatar(campo, bruto) {
  const v = (bruto ?? "").trim();
  if (!v) return "";
  if (campo.tipo === "date") return v.split("-").reverse().join("/");
  if (campo.maiusculo) return v.toUpperCase();
  if (campo.mac) {
    const hex = v.replace(/[:\-.\s]/g, "");
    if (/^[0-9a-f]{12}$/i.test(hex)) return hex.toUpperCase().match(/../g).join(":");
  }
  return v;
}

/**
 * gerar(modelo, valores, opcoes) → { secoes: [{titulo, linhas:[{rotulo, valor}]}], pendencias: [] }
 * valores: { idDoCampo: texto }; opcoes: { incluir: {prefixo: bool}, titulos: {prefixo: texto} }
 */
function gerar(modelo, valores, { incluir = {}, titulos = {} } = {}) {
  const pendencias = [];
  const secoes = modelo.secoes
    .filter(s => !s.opcional || incluir[s.opcional] !== false)
    .map(s => {
      const titulo = (s.opcional && titulos[s.opcional]?.trim()) || s.titulo;
      const linhas = s.campos.map(campo => {
        const valor = formatar(campo, valores[campo.id]);
        const onde = s.opcional ? `${titulo}: ${campo.rotulo}` : campo.rotulo;
        if (!valor) pendencias.push(`${onde} em branco`);
        else if (campo.ip && !IPV4.test(valor))
          pendencias.push(`${onde} não parece um IPv4 válido`);
        else if (campo.mac && !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(valor))
          pendencias.push(`${onde} incompleto ou inválido`);
        const final = valor || "XXX";
        return campo.frase
          ? { rotulo: "", valor: campo.frase(final) }
          : { rotulo: campo.rotulo, valor: final };
      });
      return {
        titulo,
        mostrarTitulo: Boolean(s.opcional) || s.titulo === "IPv4" || s.titulo === "IPv6",
        linhas,
      };
    });
  return { secoes, pendencias };
}

// Tira acentos e deixa em minúsculas, para comparar textos.
function semAcento(s) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// Lê o TXT do Assyst ("Rótulo: valor" por linha) e devolve { idDoCampo: valor }.
function lerTxt(texto) {
  const dados = {};
  for (const linha of texto.split(/\r?\n/)) {
    const m = linha.match(/^([^:]+):(.*)$/);
    const id = m && ROTULOS[semAcento(m[1])];
    const valor = m ? m[2].trim() : "";
    if (id && valor && !/^_+$/.test(valor)) dados[id] = valor;
  }
  return dados;
}

// Sugere o modelo pelo cliente e pelo serviço. Devolve o id em MODELOS ou null.
function sugerirModelo(d) {
  const cliente = semAcento(d.nome || "");
  const servico = semAcento((d.tipoAcesso || "") + " " + (d.plano || ""));
  if (/\bailos\b/.test(cliente)) return "ailos";
  if (/\bclaro\b/.test(cliente))
    return /dedicad/.test(servico) ? "claroDedicado" : "claroBandaLarga";
  if (/interconex/.test(servico)) return "interconexao";
  if (/dedicad/.test(servico)) return "dedicado";
  if (/banda|fibra/.test(servico)) return "bandaLarga";
  return null;
}

// ---------------------------------------------------------------------
// 4. FUNÇÕES DA TELA (DOM)
// ---------------------------------------------------------------------

// Atalho para document.getElementById.
function $(id) {
  return document.getElementById(id);
}

// Cria um elemento: el("div", { className: "x" }, filho1, filho2).
function el(tag, props = {}, ...filhos) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
}

// Monta o formulário do modelo escolhido.
function montarFormulario() {
  const modelo = MODELOS[$("rel-modelo").value];
  $("rel-saida").hidden = true;
  if (!modelo) {
    // Nenhum modelo escolhido: sem campos até o usuário escolher
    $("rel-campos").replaceChildren();
    atualizarVisibilidade();
    return;
  }
  // Cards das seções opcionais (links), para o seletor do topo mostrar/esconder cada um
  const cartoesOpcionais = {};
  const cartoes = modelo.secoes.map(secao => {
    const grade = el(
      "div",
      { className: "grid-2" },
      ...secao.campos.map(campo => {
        const input = el("input", {
          type: campo.tipo || "text",
          id: "rel-f-" + campo.id,
          value: campo.hoje ? hojeISO() : campo.valor || "",
          placeholder: campo.ex || "",
          autocomplete: "off",
        });
        input.dataset.campo = campo.id;
        const caixaCampo = el(
          "div",
          { className: "campo" },
          el("label", { textContent: campo.rotulo, htmlFor: input.id }),
          input,
        );
        if (campo.largo) caixaCampo.style.gridColumn = "1 / -1";
        return caixaCampo;
      }),
    );
    const card = el(
      "div",
      { className: "form-card" },
      el("div", { className: "form-card-title", textContent: secao.titulo }),
    );
    if (secao.opcional) {
      cartoesOpcionais[secao.opcional] = card;
      const titulo = el("input", { type: "text", value: secao.titulo });
      titulo.dataset.titulo = secao.opcional;
      card.append(
        el(
          "div",
          { className: "campo" },
          el("label", { textContent: "Nome do link no relatório" }),
          titulo,
        ),
      );
    }
    card.append(grade);
    return card;
  });
  const links = modelo.secoes.filter(secao => secao.opcional);
  $("rel-campos").replaceChildren(
    ...(links.length ? [montarSelecaoDeLinks(links, cartoesOpcionais)] : []),
    ...cartoes,
  );
  atualizarVisibilidade();
}

// Card do topo: o usuário marca quais links entram no relatório (todos marcados por padrão).
// Desmarcar esconde o card do link; o gerar() só inclui os links marcados.
function montarSelecaoDeLinks(links, cartoes) {
  return el(
    "div",
    { className: "form-card" },
    el("div", { className: "form-card-title", textContent: "Links do relatório" }),
    el("p", { className: "rel-ajuda", textContent: "Marque os links que vão entrar no relatório." }),
    ...links.map(secao => {
      const marca = el("input", { type: "checkbox", checked: true });
      marca.dataset.incluir = secao.opcional;
      marca.addEventListener("change", () => {
        cartoes[secao.opcional].hidden = !marca.checked;
      });
      return el("label", { className: "rel-incluir" }, marca, " " + secao.titulo);
    }),
  );
}

// Lê o formulário, gera o relatório e mostra a pré-visualização.
function gerarRelatorio() {
  if (!MODELOS[$("rel-modelo").value]) return; // nenhum modelo escolhido
  const form = $("rel-campos");
  const coletar = (seletor, chave, prop) =>
    Object.fromEntries(
      [...form.querySelectorAll(seletor)].map(i => [i.dataset[chave], i[prop]]),
    );
  const modelo = MODELOS[$("rel-modelo").value];
  const { secoes, pendencias } = gerar(modelo, coletar("[data-campo]", "campo", "value"), {
    incluir: coletar("[data-incluir]", "incluir", "checked"),
    titulos: coletar("[data-titulo]", "titulo", "value"),
  });

  const doc = $("rel-documento");
  doc.replaceChildren(
    el("h3", { textContent: "Relatório de Entrega" }),
    ...secoes.map(s => {
      const bloco = el("section");
      if (s.mostrarTitulo) bloco.append(el("p", {}, el("strong", { textContent: s.titulo })));
      bloco.append(
        ...s.linhas.map(l =>
          el(
            "div",
            {},
            ...(l.rotulo ? [el("strong", { textContent: l.rotulo + ": " })] : []),
            l.valor,
          ),
        ),
      );
      return bloco;
    }),
  );

  // Alerta de pendências: título com a quantidade e uma lista, um item por linha
  $("rel-pendencias").hidden = !pendencias.length;
  $("rel-pendencias").replaceChildren(
    ...(pendencias.length
      ? [
          el("strong", {
            textContent: `⚠ Confira antes de enviar (${pendencias.length} ${pendencias.length === 1 ? "pendência" : "pendências"})`,
          }),
          el("ul", {}, ...pendencias.map(texto => el("li", { textContent: texto }))),
        ]
      : []),
  );
  $("rel-copiado").textContent = "";
  $("rel-saida").hidden = false;
  $("rel-saida").scrollIntoView({ behavior: "smooth", block: "start" });
}

// Copia com formatação (Word, e-mail) e em texto puro, já com as edições feitas na pré-visualização.
async function copiar() {
  const doc = $("rel-documento");
  const avisar = msg => {
    $("rel-copiado").textContent = msg;
  };
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([doc.innerHTML], { type: "text/html" }),
        "text/plain": new Blob([doc.innerText], { type: "text/plain" }),
      }),
    ]);
    avisar("✓ Relatório copiado");
  } catch {
    // Fora de HTTPS/localhost a API de área de transferência não existe: copia pela seleção.
    const selecao = window.getSelection();
    selecao.selectAllChildren(doc);
    const ok = document.execCommand("copy");
    selecao.removeAllRanges();
    avisar(
      ok ? "✓ Relatório copiado" : "Não foi possível copiar. Selecione o texto e use Ctrl+C.",
    );
  }
}

// Texto puro do relatório, já com as edições feitas na pré-visualização.
function textoDoRelatorio() {
  return $("rel-documento").innerText.trim();
}

// Protocolo e nome do cliente digitados no formulário (podem estar vazios).
function identificacao() {
  const valor = id => ($("rel-f-" + id)?.value ?? "").trim();
  return { protocolo: valor("protocolo"), nome: valor("nome") };
}

// Baixa o relatório como arquivo .txt (nome: relatorio-entrega-<protocolo>.txt).
function salvarTxt() {
  const { protocolo } = identificacao();
  const sufixo = protocolo.replace(/[^\w-]+/g, "_");
  const arquivo = new Blob([textoDoRelatorio()], { type: "text/plain;charset=utf-8" });
  const link = el("a", {
    href: URL.createObjectURL(arquivo),
    download: sufixo ? `relatorio-entrega-${sufixo}.txt` : "relatorio-entrega.txt",
  });
  link.click();
  URL.revokeObjectURL(link.href);
  $("rel-copiado").textContent = "✓ Arquivo .txt salvo";
}

// Preenche o formulário com o texto do Assyst e já gera o relatório.
function preencher() {
  const aviso = $("imp-aviso");
  const dados = lerTxt($("imp-texto").value);
  if (!Object.keys(dados).length) {
    aviso.textContent = "Nenhum campo reconhecido no texto.";
    return;
  }

  const select = $("rel-modelo");
  const sugerido = sugerirModelo(dados);
  if (sugerido) select.value = sugerido;
  montarFormulario(); // começa limpo, para não misturar dados de dois protocolos
  importado = true;
  mostrarModo("arquivo");

  if (select.value === "claroBandaLarga" && dados.ip) dados.ipf = dados.ip;
  if (select.value === "bandaLarga" && dados.ip) dados.ips = dados.ip;
  if (dados.ativacao) {
    const br = dados.ativacao.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (br) dados.ativacao = `${br[3]}-${br[2]}-${br[1]}`;
  }
  let total = 0;
  for (const input of document.querySelectorAll("#rel-campos [data-campo]")) {
    const valor = dados[input.dataset.campo];
    if (valor) {
      input.value = valor;
      if (input.value) total++;
    }
  }
  aviso.textContent =
    `${total} campos preenchidos. ` +
    (sugerido
      ? `Modelo escolhido: ${MODELOS[sugerido].nome}. Confira antes de gerar.`
      : "Não identifiquei o modelo, confira a seleção.");
  if (select.value) gerarRelatorio(); // já mostra o relatório formatado
}

// Lê um arquivo .txt para a caixa e preenche.
async function carregar(arquivo) {
  if (arquivo) {
    caixa.value = await arquivo.text();
    preencher();
  }
}

// Alterna entre "Preencher à mão" e "Colar do Assyst".
function mostrarModo(modo) {
  const arquivo = modo === "arquivo";
  $("modo-manual").setAttribute("aria-pressed", String(!arquivo));
  $("modo-arquivo").setAttribute("aria-pressed", String(arquivo));
  $("imp-card").hidden = !arquivo;
  atualizarVisibilidade();
}

// Mostra o seletor de modelo e, só depois de escolher um modelo, os campos e os botões.
// No modo "Colar do Assyst", nada aparece antes da importação.
function atualizarVisibilidade() {
  const aguardandoImportacao = !$("imp-card").hidden && !importado;
  const temModelo = Boolean($("rel-modelo").value);
  $("modelo-card").hidden = aguardandoImportacao;
  $("rel-campos").hidden = aguardandoImportacao || !temModelo;
  $("acoes").hidden = aguardandoImportacao || !temModelo;
}

// ---------------------------------------------------------------------
// 5. EVENTOS
// ---------------------------------------------------------------------

// Lista de modelos, botões de gerar, copiar, salvar em .txt e limpar.
function configurarRelatorio() {
  const select = $("rel-modelo");
  if (!select) return;
  const ids = Object.keys(MODELOS);
  const ordenados = [...ORDEM_MODELOS, ...ids.filter(id => !ORDEM_MODELOS.includes(id))];
  select.replaceChildren(
    new Option("Selecione um modelo…", ""),
    ...ordenados.map(id => new Option(MODELOS[id].nome, id)),
  );
  select.addEventListener("change", montarFormulario);
  $("rel-gerar").addEventListener("click", gerarRelatorio);
  $("rel-copiar").addEventListener("click", copiar);
  $("rel-salvar-txt").addEventListener("click", salvarTxt);
  $("rel-limpar").addEventListener("click", montarFormulario);
  montarFormulario();
}

// Botões dos dois modos e o "Limpar" que também zera a importação.
function configurarModos() {
  $("modo-manual").addEventListener("click", () => mostrarModo("manual"));
  $("modo-arquivo").addEventListener("click", () => mostrarModo("arquivo"));
  $("rel-limpar").addEventListener("click", () => {
    importado = false;
    $("imp-texto").value = "";
    $("imp-aviso").textContent = "";
    mostrarModo($("imp-card").hidden ? "manual" : "arquivo");
  });
}

// Colar, escolher arquivo e arrastar arquivo para a caixa do Assyst.
function configurarImportacao() {
  caixa = $("imp-texto");
  // Ctrl+V na caixa já preenche e formata
  caixa.addEventListener("paste", () => setTimeout(preencher, 0));
  $("imp-colar").addEventListener("click", async () => {
    try {
      caixa.value = await navigator.clipboard.readText();
      preencher();
    } catch {
      caixa.focus();
      $("imp-aviso").textContent =
        "O navegador não liberou a área de transferência. Use Ctrl+V na caixa.";
    }
  });
  $("imp-preencher").addEventListener("click", preencher);
  $("imp-arquivo").addEventListener("change", e => {
    carregar(e.target.files[0]);
    e.target.value = "";
  });
  caixa.addEventListener("dragover", e => e.preventDefault());
  caixa.addEventListener("drop", e => {
    if (e.dataTransfer.files.length) {
      e.preventDefault();
      carregar(e.dataTransfer.files[0]);
    }
  });
}

// Liga tudo na página. O main.js chama esta função quando a página já carregou.
export function initRelatorios() {
  configurarRelatorio();
  configurarModos();
  configurarImportacao();
}
