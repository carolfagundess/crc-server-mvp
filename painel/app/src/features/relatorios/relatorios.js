// =====================================================================
// Relatórios de Entrega
//
// - Cada modelo é só uma lista de seções e campos (veja MODELOS).
//   Para criar um modelo novo, acrescente um item em MODELOS.
// - Recursos opcionais do motor, usados por exemplo nos modelos "Sicoob – Dedicado (e-mail)" e "Sicoob – MPLS (e-mail)":
//     derivado: f => texto   campo calculado a partir de outros (f("id")); não vira caixa no formulário
//     soEntrada: true        seção só para digitar dados; não aparece no relatório
//     ocultarTitulo: true    esconde o título da seção no relatório (por padrão todas mostram)
//     saudacao: true         o campo já começa com "Bom dia Pessoal," ou "Boa tarde Pessoal," (pela hora)
// - Conferências de um campo (avisam no próprio campo e na lista de pendências, mas nunca
//   bloqueiam copiar ou salvar): ip, mac, mascara, vlan (1 a 4094 ou N/A), num (só números).
//   Também há conferências entre campos: GW × IP × máscara (ids "ip", "gw", "mask") e SN × MAC.
// - copia: "idDoOutroCampo"   o campo repete o valor de outro até ser editado à mão.
// - A pré-visualização é ao vivo; "Ajustar texto" pausa a atualização para editar o texto à mão.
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
  concentrador: "concentrador",
  "interface unifique": "ifUnifique",
  "endereco da filial": "endereco",
  // "Vlan" aparece à parte em lerTxt (pode vir duas vezes na Interconexão).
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
          novoCampo("vlanConc", "Vlan", { valor: "N/A", vlan: true }),
        ],
      },
      {
        titulo: "Filial",
        campos: [
          ...local({ rotulo: "Endereço da Filial" }).campos,
          novoCampo("interface", "Interface", { ex: "Ether5" }),
          novoCampo("vlan", "Vlan", { valor: "N/A", vlan: true, copia: "vlanConc" }),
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
          novoCampo("protocolo", "Protocolo", { num: true }),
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
          novoCampo("vlan", "Vlan", { vlan: true }),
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
          novoCampo("mask", "MASK", { valor: "255.255.255.252", mascara: true }),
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
  sicoobPedido: {
    nome: "Sicoob – Dedicado (e-mail)",
    secoes: [
      {
        titulo: "Dados do pedido",
        soEntrada: true,
        campos: [
          novoCampo("pedido", "Número do pedido"),
          novoCampo("coop", "Cooperativa"),
          novoCampo("pa", "Número do PA"),
          novoCampo("logradouro", "Endereço completo", { largo: true }),
          novoCampo("cidade", "Cidade"),
          novoCampo("uf", "UF", { maiusculo: true }),
          novoCampo("cep", "CEP"),
        ],
      },
      {
        titulo: "E-mail",
        ocultarTitulo: true,
        campos: [
          novoCampo("para", "PARA", { valor: "dctelecom@sicoob.com.br" }),
          novoCampo("assunto", "ASSUNTO", {
            derivado: f =>
              `PEDIDO INTERNET CONCLUÍDO - Unifique - Pedido: ${f("pedido")} – Coop ${f("coop")}-${f("pa")} - ${f("cidade")} / ${f("uf")}`,
          }),
        ],
      },
      {
        titulo: "Dados da entrega",
        ocultarTitulo: true,
        campos: [
          novoCampo("entrega", "Data da entrega", { tipo: "date", hoje: true }),
          novoCampo("pedidoLinha", "Pedido", { derivado: f => f("pedido") }),
          novoCampo("coopLinha", "Cooperativa", { derivado: f => `${f("coop")}-${f("pa")}` }),
          novoCampo("enderecoLinha", "Endereço", {
            derivado: f => `${f("logradouro")} - ${f("cidade")} / ${f("uf")} - CEP ${f("cep")}`,
          }),
          novoCampo("servico", "Serviço", { valor: "Novo Circuito" }),
          novoCampo("operadora", "Operadora", { valor: "Unifique" }),
          novoCampo("tipoCircuito", "Tipo de circuito", { valor: "Dedicado" }),
        ],
      },
      {
        titulo: "Informações do Equipamento",
        campos: [
          novoCampo("modeloRoteador", "Modelo Roteador", { valor: "FortiGate-40F" }),
          novoCampo("portaLan", "Porta Lan", { valor: "lan1, lan2, lan3" }),
        ],
      },
      {
        titulo: "Informações do circuito",
        campos: [
          novoCampo("circuito", "Designação"),
          novoCampo("velocidade", "Velocidade", { ex: "100 Mbps" }),
        ],
      },
      {
        titulo: "Dados de Endereçamento IP Lan",
        campos: [
          novoCampo("gwLan", "Gateway", { ip: true }),
          novoCampo("ipIni", "Início IP Lan Válido", { ip: true }),
          novoCampo("ipFim", "Fim IP Lan Valido", { ip: true }),
          novoCampo("maskLan", "Máscara", { mascara: true }),
          novoCampo("dns1", "DNS Primário", { valor: "189.45.192.3", ip: true }),
          novoCampo("dns2", "DNS Secundário", { valor: "177.200.200.20", ip: true }),
        ],
      },
      {
        titulo: "Dados de Endereçamento IP Wan",
        campos: [
          novoCampo("ipWan", "IP CPE Wan", { ip: true }),
          novoCampo("maskWan", "Máscara", { valor: "255.255.255.254", mascara: true }),
        ],
      },
    ],
  },
  sicoobMpls: {
    nome: "Sicoob – MPLS (e-mail)",
    secoes: [
      {
        titulo: "Dados do pedido",
        soEntrada: true,
        campos: [
          novoCampo("pedido", "Número do pedido"),
          novoCampo("coop", "Cooperativa"),
          novoCampo("pa", "Número do PAC"),
          novoCampo("rua", "Rua", { largo: true, ex: "Rua, número" }),
          novoCampo("bairro", "Bairro"),
          novoCampo("cidade", "Cidade"),
          novoCampo("uf", "UF", { maiusculo: true }),
          novoCampo("cep", "CEP"),
        ],
      },
      {
        titulo: "Assunto e saudação",
        ocultarTitulo: true,
        campos: [
          novoCampo("assunto", "ASSUNTO", {
            derivado: f =>
              `PEDIDO MPLS CONCLUÍDO - Unifique - Pedido: ${f("pedido")} – Coop ${f("coop")}-${f("pa")} - ${f("cidade")} / ${f("uf")}`,
          }),
          novoCampo("saudacao", "Saudação", { saudacao: true, frase: v => v }),
        ],
      },
      {
        titulo: "Dados da entrega",
        ocultarTitulo: true,
        campos: [
          novoCampo("entrega", "Data da entrega", { tipo: "date", hoje: true }),
          novoCampo("pedidoLinha", "Pedido", { derivado: f => f("pedido") }),
          novoCampo("coopLinha", "Cooperativa", { derivado: f => `${f("coop")}-${f("pa")}` }),
          novoCampo("central", "Central"),
          novoCampo("enderecoLinha", "Endereço", {
            derivado: f => `${f("rua")}, ${f("bairro")} - ${f("cidade")} / ${f("uf")} - CEP ${f("cep")}`,
          }),
          novoCampo("servico", "Serviço", { valor: "Ativação" }),
          novoCampo("operadora", "Operadora", { valor: "Unifique" }),
          novoCampo("tipoCircuito", "Tipo de circuito", { valor: "MPLS" }),
          novoCampo("parceiro", "Parceiro Última Milha", { ex: "Rede parceira" }),
        ],
      },
      {
        titulo: "Informações do Equipamento",
        campos: [
          novoCampo("modeloRoteador", "Modelo Roteador", {
            valor: "Juniper SRX300",
            ex: "Juniper SRX300 ou Juniper SRX340",
          }),
          novoCampo("portaLan", "Porta Lan", { ex: "Interface Link 0/1" }),
          novoCampo("portaLoop", "Porta Loopback1030", { valor: "lo0" }),
          novoCampo("portaWan", "Porta Wan", { valor: "Interface Link 0/0" }),
        ],
      },
      {
        titulo: "Informações do circuito",
        campos: [
          novoCampo("os", "OS"),
          novoCampo("circuito", "Designação"),
          novoCampo("circuitoGer", "Designação de Gerência", { derivado: f => f("circuito") }),
          novoCampo("velocidade", "Velocidade", { ex: "100 Mbps" }),
        ],
      },
      {
        titulo: "Dados de Endereçamento IP Lan",
        campos: [
          novoCampo("ipLan", "IP Lan", { ip: true }),
          novoCampo("maskLan", "Máscara Lan", { mascara: true }),
        ],
      },
      {
        titulo: "Dados de Endereçamento IP Loopback1030",
        campos: [
          novoCampo("ipLoop", "IP Loopback1030", { ip: true }),
          novoCampo("maskLoop", "Máscara Loopback1030", { valor: "255.255.255.255", mascara: true }),
        ],
      },
      {
        titulo: "Dados de Endereçamento IP Wan",
        campos: [
          novoCampo("ipWan", "IP CPE Wan", { ip: true }),
          novoCampo("maskWan", "Máscara Wan", { mascara: true }),
        ],
      },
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
          novoCampo("mask", "MASK", { valor: "255.255.255.0", mascara: true }),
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
          novoCampo("mask", "Mask", { valor: "255.255.255.252", mascara: true }),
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

// true enquanto o texto da pré-visualização está sendo ajustado à mão (botão "Ajustar texto").
let ajustando = false;

// ---------------------------------------------------------------------
// 2. FUNÇÕES DOS MODELOS
// ---------------------------------------------------------------------

// Data de hoje no formato do campo de data (AAAA-MM-DD), pelo relógio local do computador.
function hojeISO() {
  const d = new Date();
  const dois = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

// Saudação pelo relógio do computador: antes do meio-dia "Bom dia", depois "Boa tarde".
function saudacaoDoDia() {
  return new Date().getHours() < 12 ? "Bom dia Pessoal," : "Boa tarde Pessoal,";
}

// Cria um campo do formulário. `extra` pode ter: valor, ex, tipo, largo, maiusculo, frase, hoje (data de hoje como valor inicial),
// saudacao (bom dia/boa tarde conforme a hora),
// conferências (ip, mac, mascara, vlan, num), copia e derivado.
function novoCampo(id, rotulo, extra = {}) {
  return { id, rotulo, ...extra };
}

// Seção "Dados do cliente", igual em quase todos os modelos.
function cabecalho({ nome = "", tipoAcesso }) {
  return {
    titulo: "Dados do cliente",
    campos: [
      novoCampo("protocolo", "Protocolo", { num: true }),
      novoCampo("nome", "Nome do cliente", { valor: nome }),
      novoCampo("circuito", "Designação/Código do Circuito", { num: true }),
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
      novoCampo(prefixo + "circ", "Código do Circuito", { num: true }),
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

// IPv4 → número de 32 bits (para comparar redes).
function ipParaNumero(ip) {
  return ip.split(".").reduce((a, o) => a * 256 + Number(o), 0) >>> 0;
}

// Máscara válida: IPv4 formado por 1s seguidos de 0s (e não 0.0.0.0).
function mascaraValida(v) {
  if (!IPV4.test(v)) return false;
  const n = ipParaNumero(v);
  return n !== 0 && /^1*0*$/.test(n.toString(2).padStart(32, "0"));
}

// Confere um campo preenchido (já formatado). Devolve o aviso, que completa a frase
// "<campo> <aviso>", ou "" se estiver tudo certo. `fmt` tem os valores formatados de todos os campos.
function conferir(campo, v, fmt) {
  if (campo.mascara) {
    if (!mascaraValida(v)) return "não é uma máscara válida";
  } else if (campo.ip && !IPV4.test(v)) return "não parece um IPv4 válido";
  if (campo.mac && !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(v)) return "incompleto ou inválido";
  if (campo.vlan && v.toUpperCase() !== "N/A" && !(/^\d+$/.test(v) && +v >= 1 && +v <= 4094))
    return "deve ser de 1 a 4094 ou N/A";
  if (campo.num && !/^\d+$/.test(v)) return "deve ter só números";
  // Entre campos (só nos modelos que usam estes ids)
  if (campo.id === "sn" && fmt.mac && v.replace(/\W/g, "") === fmt.mac.replace(/\W/g, ""))
    return "está igual ao MAC, confira a etiqueta";
  if (campo.id === "gw" && IPV4.test(v) && IPV4.test(fmt.ip || "") && mascaraValida(fmt.mask || "")) {
    if (v === fmt.ip) return "está igual ao IP";
    const m = ipParaNumero(fmt.mask);
    if ((ipParaNumero(v) & m) >>> 0 !== (ipParaNumero(fmt.ip) & m) >>> 0)
      return "está fora da rede do IP com essa máscara";
  }
  return "";
}

/**
 * gerar(modelo, valores, opcoes) → { secoes, pendencias, avisos }
 *   secoes: [{titulo, mostrarTitulo, linhas:[{rotulo, valor}]}]
 *   pendencias: lista de textos (campo em branco ou com aviso)
 *   avisos: { idDoCampo: texto } para marcar o campo na tela; texto "" = campo em branco
 * valores: { idDoCampo: texto }; opcoes: { incluir: {prefixo: bool}, titulos: {prefixo: texto} }
 */
function gerar(modelo, valores, { incluir = {}, titulos = {} } = {}) {
  const pendencias = [];
  const avisos = {};
  // Valor formatado de cada campo de entrada, para as conferências e para os campos derivados.
  const fmt = {};
  for (const s of modelo.secoes)
    for (const c of s.campos) if (!c.derivado) fmt[c.id] = formatar(c, valores[c.id]);
  // f(id): valor formatado do campo `id`, ou "XXX" se estiver em branco (usado pelos campos derivados).
  const f = id => fmt[id] || "XXX";
  const secoes = modelo.secoes
    .filter(s => !s.opcional || incluir[s.opcional] !== false)
    .map(s => {
      const titulo = (s.opcional && titulos[s.opcional]?.trim()) || s.titulo;
      const linhas = s.campos.map(campo => {
        // Campo derivado: calculado a partir de outros; as pendências já saem dos campos de entrada.
        if (campo.derivado) return { rotulo: campo.rotulo, valor: campo.derivado(f) };
        const valor = fmt[campo.id];
        const onde = s.opcional ? `${titulo}: ${campo.rotulo}` : campo.rotulo;
        const aviso = valor ? conferir(campo, valor, fmt) : "";
        if (!valor) {
          pendencias.push(`${onde} em branco`);
          avisos[campo.id] = "";
        } else if (aviso) {
          pendencias.push(`${onde} ${aviso}`);
          avisos[campo.id] = aviso;
        }
        const final = valor || "XXX";
        return campo.frase
          ? { rotulo: "", valor: campo.frase(final) }
          : { rotulo: campo.rotulo, valor: final };
      });
      return {
        titulo,
        mostrarTitulo: !s.ocultarTitulo,
        soEntrada: Boolean(s.soEntrada),
        linhas,
      };
    });
  // Seções "só entrada" servem para digitar dados e não aparecem no relatório.
  return { secoes: secoes.filter(s => !s.soEntrada), pendencias, avisos };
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
// Os "Vlan" vêm em dados.vlans, na ordem em que aparecem (na Interconexão: concentrador, filial).
function lerTxt(texto) {
  const dados = {};
  const vlans = [];
  for (const linha of texto.split(/\r?\n/)) {
    const m = linha.match(/^([^:]+):(.*)$/);
    if (!m) continue;
    const rotulo = semAcento(m[1]);
    const valor = m[2].trim();
    if (!valor || /^_+$/.test(valor)) continue;
    if (rotulo === "vlan") vlans.push(valor);
    else if (ROTULOS[rotulo]) dados[ROTULOS[rotulo]] = valor;
  }
  if (vlans.length) dados.vlans = vlans;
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
  destravar(); // trocar de modelo, limpar ou importar descarta os ajustes feitos à mão
  if (!modelo) {
    // Nenhum modelo escolhido: sem campos até o usuário escolher
    $("rel-campos").replaceChildren();
    atualizarVisibilidade();
    atualizarPrevia();
    return;
  }
  // Cards das seções opcionais (links), para o seletor do topo mostrar/esconder cada um
  const cartoesOpcionais = {};
  const cartoes = modelo.secoes.map(secao => {
    const grade = el(
      "div",
      { className: "grid-2" },
      ...secao.campos.filter(campo => !campo.derivado).map(campo => {
        const input = el("input", {
          type: campo.tipo || "text",
          id: "rel-f-" + campo.id,
          value: campo.hoje ? hojeISO() : campo.saudacao ? saudacaoDoDia() : campo.valor || "",
          placeholder: campo.ex || "",
          autocomplete: "off",
        });
        input.dataset.campo = campo.id;
        const caixaCampo = el(
          "div",
          { className: "campo" },
          el("label", {
            textContent: campo.rotulo + (campo.copia ? " (copia a do concentrador)" : ""),
            htmlFor: input.id,
          }),
          input,
          el("div", { className: "rel-aviso" }), // aviso do campo (preenchido em atualizarPrevia)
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
  atualizarPrevia();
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

// Campos do modelo escolhido, numa lista só.
function camposDoModelo() {
  return (MODELOS[$("rel-modelo").value]?.secoes ?? []).flatMap(s => s.campos);
}

// Campo com `copia`: repete o valor do outro campo até ser editado à mão.
function sincronizarCopias(input) {
  const todos = camposDoModelo();
  const campo = todos.find(c => c.id === input.dataset.campo);
  if (!campo) return; // não é um campo do formulário (marca de link, nome do link)
  if (campo.copia) input.dataset.proprio = "1";
  for (const outro of todos) {
    const destino = outro.copia === campo.id && $("rel-f-" + outro.id);
    if (destino && !destino.dataset.proprio) destino.value = input.value;
  }
}

// Mostra, em cada campo, o aviso (ou só a marca, se estiver em branco).
function marcarAvisos(avisos) {
  for (const input of $("rel-campos").querySelectorAll("[data-campo]")) {
    const caixaCampo = input.closest(".campo");
    const id = input.dataset.campo;
    caixaCampo.classList.toggle("rel-alerta", id in avisos);
    caixaCampo.querySelector(".rel-aviso").textContent = avisos[id] || "";
  }
}

// Lê o formulário e atualiza a pré-visualização, as pendências e os avisos dos campos.
// Chamada a cada alteração. Com "Ajustar texto" ligado, o texto não é refeito (não perde edições).
function atualizarPrevia() {
  const modelo = MODELOS[$("rel-modelo").value];
  const doc = $("rel-documento");
  for (const id of ["rel-copiar", "rel-salvar-txt", "rel-ajustar"])
    $(id).disabled = !modelo;
  $("rel-copiado").textContent = "";
  if (!modelo) {
    doc.replaceChildren(el("p", { textContent: "Escolha o modelo para começar." }));
    $("rel-status").textContent = "";
    $("rel-pendencias").hidden = true;
    return;
  }

  const form = $("rel-campos");
  const coletar = (seletor, chave, prop) =>
    Object.fromEntries(
      [...form.querySelectorAll(seletor)].map(i => [i.dataset[chave], i[prop]]),
    );
  const { secoes, pendencias, avisos } = gerar(modelo, coletar("[data-campo]", "campo", "value"), {
    incluir: coletar("[data-incluir]", "incluir", "checked"),
    titulos: coletar("[data-titulo]", "titulo", "value"),
  });
  marcarAvisos(avisos);

  if (!ajustando) {
    doc.replaceChildren(
      el("h3", { textContent: `Relatório de Entrega — ${modelo.nome}` }),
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
  }

  // Alerta de pendências: título com a quantidade e uma lista, um item por linha
  const mostrarPendencias = !ajustando && pendencias.length > 0;
  $("rel-pendencias").hidden = !mostrarPendencias;
  $("rel-pendencias").replaceChildren(
    ...(mostrarPendencias
      ? [
          el("strong", {
            textContent: `⚠ Confira antes de enviar (${pendencias.length} ${pendencias.length === 1 ? "pendência" : "pendências"})`,
          }),
          el("ul", {}, ...pendencias.map(texto => el("li", { textContent: texto }))),
        ]
      : []),
  );
  $("rel-status").textContent = ajustando
    ? "Texto em ajuste manual: os campos não alteram o relatório."
    : pendencias.length
      ? ""
      : "✓ Pronto para enviar";
}

// Sai do ajuste manual (o próximo atualizarPrevia() volta a sincronizar com os campos).
function destravar() {
  ajustando = false;
  $("rel-documento").contentEditable = "false";
  $("rel-ajustar").textContent = "Ajustar texto";
}

// "Ajustar texto" libera a edição e pausa a atualização; "Descartar ajustes" volta a sincronizar.
function alternarAjuste() {
  if (ajustando) {
    destravar();
  } else {
    ajustando = true;
    $("rel-documento").contentEditable = "true";
    $("rel-ajustar").textContent = "Descartar ajustes";
    $("rel-documento").focus();
  }
  atualizarPrevia();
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

// Preenche o formulário com o texto do Assyst. A pré-visualização acompanha e os campos que
// faltam ficam marcados.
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
  if (dados.vlans) {
    // Interconexão: a primeira Vlan é do concentrador e a segunda, da filial.
    if (select.value === "interconexao") {
      dados.vlanConc = dados.vlans[0];
      dados.vlan = dados.vlans[1] || dados.vlans[0];
    } else dados.vlan = dados.vlans[0];
  }
  let total = 0;
  const inputs = [...document.querySelectorAll("#rel-campos [data-campo]")];
  for (const input of inputs) {
    const valor = dados[input.dataset.campo];
    if (valor) {
      input.value = valor;
      if (input.value) total++;
    }
  }
  // Campo que copia outro e veio com valor diferente: já é "editado", não copia mais.
  for (const campo of camposDoModelo().filter(c => c.copia)) {
    if ($("rel-f-" + campo.id).value !== $("rel-f-" + campo.copia).value)
      $("rel-f-" + campo.id).dataset.proprio = "1";
  }
  atualizarPrevia();
  // Não gera nada à parte: os campos que faltam ficam marcados e o usuário preenche.
  const vazios = inputs.filter(i => !i.value.trim());
  aviso.textContent =
    `${total} campos preenchidos. ` +
    (sugerido
      ? `Modelo escolhido: ${MODELOS[sugerido].nome}. `
      : "Não identifiquei o modelo, confira a seleção. ") +
    (vazios.length
      ? `Faltam ${vazios.length} campos (marcados em amarelo); preencha-os.`
      : "Tudo preenchido, confira o relatório.");
  vazios[0]?.focus();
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
  $("rel-saida").hidden = aguardandoImportacao;
  $("rel-campos").hidden = aguardandoImportacao || !temModelo;
  $("acoes").hidden = aguardandoImportacao || !temModelo;
}

// ---------------------------------------------------------------------
// 5. EVENTOS
// ---------------------------------------------------------------------

// Lista de modelos, pré-visualização ao vivo e botões de ajustar, copiar, salvar em .txt e limpar.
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
  // Qualquer alteração no formulário (campos, marcas de link, nome do link) atualiza a prévia.
  $("rel-campos").addEventListener("input", e => {
    sincronizarCopias(e.target);
    atualizarPrevia();
  });
  $("rel-ajustar").addEventListener("click", alternarAjuste);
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
