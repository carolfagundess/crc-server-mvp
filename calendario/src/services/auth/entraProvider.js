// Provedor MICROSOFT ENTRA ID (OIDC) — preparado, ainda DESLIGADO.
// Ativar quando a TI enviar os dados:
//   AUTH_PROVIDER=entra
//   ENTRA_TENANT_ID=...      ENTRA_CLIENT_ID=...      ENTRA_CLIENT_SECRET=...
//   ENTRA_ADMIN_GROUP_ID=... (Object ID do grupo CRC-Escalas-Admin)
//   ENTRA_REDIRECT_URI=https://<dominio>/calendario/auth/microsoft/callback
// Fluxo previsto (Authorization Code + PKCE):
//   1. GET /calendario/auth/microsoft         -> redireciona para login.microsoftonline.com
//   2. GET /calendario/auth/microsoft/callback -> troca o code pelo id_token,
//      valida assinatura/issuer/audience, confere se o usuário está no grupo admin
//      e emite o MESMO JWT interno usado hoje ({ sub, name, role }).
// Assim o restante do sistema (requireAuth, telas) não muda.
const { entra } = require('../../config/env');

exports.name = 'entra';
exports.configured = () => Boolean(entra.tenantId && entra.clientId && entra.clientSecret && entra.adminGroupId && entra.redirectUri);
exports.authenticate = () => null; // não aceita usuário/senha
exports.startUrl = () => { throw Object.assign(new Error('Login Microsoft ainda não configurado'), { status: 501 }); };
exports.handleCallback = async () => { throw Object.assign(new Error('Login Microsoft ainda não configurado'), { status: 501 }); };
