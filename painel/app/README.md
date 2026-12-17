# Painel de Ferramentas — CRC

MVP (em homologação) de um painel web para centralizar ferramentas do setor, usado para provisionar acessos, gerar scripts de rede e consultar equipamentos recomendados por modalidade/plano.

Projeto 100% front-end (HTML + CSS + JavaScript puro), sem backend, sem build e sem dependências externas. Todo o processamento acontece no navegador.

## Status

🚧 **MVP em homologação** — em validação com o setor antes de virar versão estável.

## Estrutura de arquivos

```
mvp-painel-CRC/
├── index.html                        # Estrutura das páginas e formulários
├── src/
│   ├── core/
│   │   └── main.js                   # Navegação entre páginas e wiring dos eventos
│   ├── features/
│   │   ├── acessos/novo-acesso.js     # Lógica do Novo Acesso
│   │   ├── ciasc/ciasc.js             # Lógica das Ferramentas CIASC
│   │   ├── wifi/wifi.js               # Lógica do Wifi Business
│   │   ├── equipamentos/equip.js      # Lógica do Verificador de Equipamentos
│   │   ├── ipv4/ipv4.js               # Lógica da Calculadora de Redes IPv4
│   │   └── relatorios/relatorios.js   # Lógica dos Relatórios de Entrega (modelos, importação do Assyst)
│   └── shared/
│       └── styles/style.css          # Estilos (tema, layout, componentes)
└── README.md                          # Este arquivo
```

## Como rodar

Não é necessário instalar nada. Basta abrir o `index.html` diretamente no navegador, ou servir a pasta com um servidor estático simples, por exemplo:

```bash
npx serve .
# ou
python3 -m http.server 8080
```

Depois acesse `http://localhost:8080`.

## Funcionalidades

### 🏠 Início
Página inicial com cards de atalho para cada ferramenta.

### 🔌 Novo Acesso
Ferramenta unificada para provisionar um equipamento novo. Gera, a partir de um único formulário:
- **Identity** (nome do dispositivo)
- **RADIUS** (incluindo DNS e service)
- **NTP** (com opções para RouterOS v6 e v7)

Suporta modelos **Dedicado/Banda Larga** e **Interconexão**, e tipos de acesso **GPON** e **PTP**, com campos específicos para cada caso (SN/MAC da ONU no GPON; switches e IP remoto no PTP). Também é possível gerar apenas o bloco de RADIUS ou apenas o de NTP.

### 🛠️ Ferramentas CIASC
Duas sub-ferramentas selecionáveis:
- **Gerador de script de sub-interfaces (VLANs) + QoS**, com suporte a múltiplas portas TAGG, VLANs pré-definidas e criação de VLANs/pseudo-wires novos.
- **Gerador de observação de cadastro CIASC — ZXR10**, a partir de SN da ONU, IP de gerência, IP de loopback e VLANs selecionadas.

### 📶 Wifi Business
Gerador modular de scripts MikroTik, com:
- Escolha de AP para adoção (TP-Link/Omada ou Ubiquiti/UniFi, ou nenhum)
- Ativação opcional de Hotspot (Wifeed ou Mambo, com identificador obrigatório para Mambo)
- Seleção de VLANs a provisionar na Bridge-LAN (Hotspot, Máquina de Cartão, Corporativo, Reserva, Gerência)

### 📋 Verificador de Equipamentos
Consulta em cascata (Modalidade → Viabilidade → Plano) que retorna o equipamento recomendado, com observações e, quando aplicável, alerta de regra especial (ex.: acessos PTP que dependem de projeto de engenharia).

As regras desta ferramenta ficam direto no `index.html`, nas áreas `eq-view-*` (uma por modalidade), e devem ser atualizadas ali conforme o portfólio de equipamentos mudar. O `equip.js` só alterna qual área é exibida.

### 🧮 Calculadora de Redes IPv4
Calculadora de sub-redes IPv4, inspirada na ferramenta do site24x7:
- Informe o **Endereço de Rede** e a **Máscara de Sub-rede** (lista de `/0` a `/32`) para calcular faixa de host, broadcast, máscara curinga e notação CIDR.
- Divida a rede em múltiplas sub-redes informando **Nº de Sub-redes Desejado** ou **Hosts Necessários por Sub-rede** (apenas um dos dois) — o resultado exibe uma tabela com **Detalhes da Sub-rede** (Subnet ID, endereço, faixa de host e broadcast) para cada sub-rede gerada, com limite de 256 linhas exibidas por segurança/performance.
- Traz um tutorial recolhível ("Como usar esta calculadora") explicando o preenchimento dos campos.

### 📄 Relatórios de Entrega
Gera o relatório de entrega de um circuito a partir de um **modelo**: Dedicado, Interconexão, Banda Larga e modelos específicos de clientes.
- Primeiro escolha o modelo; só então os campos aparecem.
- Dois modos de preenchimento: **à mão**, ou **colando do Assyst** ("Copiar Relatório Entrega"; também aceita arquivo `.txt`, colar com Ctrl+V, botão **Colar e formatar** ou arrastar o arquivo). A importação sugere o modelo, preenche os campos e marca os que faltam. Na Interconexão reconhece também Concentrador, Interface Unifique, Endereço da Filial e as duas Vlan (a primeira é do concentrador, a segunda da filial).
- **Pré-visualização ao vivo**: atualiza a cada alteração, sem botão de gerar. Em telas largas fica fixa à direita do formulário; em telas estreitas, abaixo dele. Todas as seções mostram o título, e o nome do modelo vai no título do relatório.
- **Avisos** no próprio campo e na lista de pendências: campo em branco, IPv4, máscara, GW (diferente do IP e na mesma rede), VLAN (1 a 4094 ou N/A), protocolo e código do circuito (só números), MAC e SN igual ao MAC. Os avisos não bloqueiam copiar nem salvar.
- **Ajustar texto** libera a edição do documento e pausa a atualização pelos campos; **Descartar ajustes** volta a sincronizar. As edições só se perdem nesse clique, ao limpar, ao trocar de modelo ou ao importar.
- Na Interconexão, a Vlan da filial copia a do concentrador até ser editada à mão.
- Modelo Ailos: os links podem ser renomeados e marcados para entrar ou não no relatório.
- **Copiar relatório** (com formatação, para colar em e-mail ou Word) e **Salvar em .txt** (`relatorio-entrega-<protocolo>.txt`).
- Modelos **Sicoob – Dedicado (e-mail)** e **Sicoob – MPLS (e-mail)**: geram ASSUNTO e o corpo do e-mail a partir de poucos dados do pedido. O MPLS traz ainda a saudação automática (Bom dia / Boa tarde pela hora do computador).
- Recursos opcionais de um modelo: `derivado` (campo calculado a partir de outros, sem caixa no formulário), `soEntrada` (seção só para digitar, fora do relatório), `ocultarTitulo` (esconde o título da seção no relatório), `copia` (repete outro campo até ser editado) e `saudacao` (campo que começa com Bom dia ou Boa tarde conforme a hora).
- Para criar um modelo novo, acrescente um item em `MODELOS` no `relatorios.js`. Nada é salvo no navegador (há senha de PPPoE no formulário); use só dados fictícios nos exemplos.

## Todas as ferramentas oferecem

- Botão **Gerar/Calcular** para montar o texto/script ou o resultado do cálculo
- Botão **Copiar** para copiar o resultado para a área de transferência (com mensagem de confirmação)
- Botão **Limpar/Novo** para reiniciar o formulário

(Os Relatórios de Entrega seguem esse padrão e acrescentam o botão **Salvar em .txt**.)

## Tecnologias

- HTML5
- CSS3 (variáveis CSS para tema/cores)
- JavaScript (vanilla, sem frameworks)

## Próximos passos sugeridos

- [ ] Validar regras de negócio de cada ferramenta com o setor responsável
- [ ] Definir processo de atualização dos dados de equipamentos/planos
- [ ] Avaliar necessidade de persistência (histórico de gerações) e/ou backend
- [ ] Testes em diferentes navegadores/resoluções antes da versão estável
