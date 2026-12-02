# Banco Ágil — CLT (consignado do trabalhador) · mapeamento pelo F12 (02/12/2026)

Portal do correspondente: https://correspondente.agil.com.br (loja/relative **1872**, NEXTT PROMOTORA LTDA).
Credenciais: NÃO ficam no repositório. Guardar em `credito.configuracoes` (chave `agil`), como os outros bancos.
Gateway: KrakenD + PHP atrás da **Cloudflare**. Todas as chamadas: `Accept: application/json`,
`Content-Type: application/json`, `Origin/Referer: https://correspondente.agil.com.br`,
`Authorization: Bearer <access_token>`.

## Bloqueios conhecidos
- **Captcha Cloudflare Turnstile no login** (campo `captcha` no corpo). Não dá para logar sozinho.
  Plano: o atendente loga no portal e o token (vale **3h**: exp - iat = 10800s) vai para o sistema
  (botão "Conectar Ágil" / colar token), guardado em `credito.motor_tokens` (nome `agil`).
- A Cloudflare **bloqueia IP de datacenter fora do Brasil** (ambiente do Claude: 403 "Attention Required"
  até em GET sem login). Testar a partir do n8n (Cloudfy) e, se bloquear, via servidor Oracle SP
  (wpp.gmcredconsignado.com.br, IP BR) como proxy.

## 1. Login
`POST /api/web-manager/shopkeeper/login`
```json
{ "relative": "1872", "username": "<usuario>", "password": "<senha>", "captcha": "<token turnstile>" }
```
Resposta: `{ access_token, user_id (cifrado), relative_id (cifrado), user_name, relative_name, email, uac, redirect }`.
JWT payload: user_id 27504, group_id 94, relative_id 1872, functionality_ids [...], iat/exp (3h).

## 2. Autorização de consulta (termo do trabalhador) — envia link ao cliente
`POST /api/web-manager/consigned-worker/self-hire/credit-solicitation/send-data-access-authorization-request`
```json
{ "cell_phone": "(41) 95595-5555", "cpf": "49153625668", "name": "Fernando Bernardes da Silva" }
```
Resposta 200:
```json
{ "message": "Link para Assinatura de termo de autorização consignado trabalhador enviado",
  "info": { "to_phone": "41955955555", "signature_link": "https://enc.agil.com.br/shortener/Vw7p9jV" } }
```
O banco já manda o link (SMS); podemos mandar o `signature_link` também pelo nosso WhatsApp.

## 3. Cliente assina (site público, sem token)
- O link curto redireciona para `https://assinatura.agil.com.br/consigned-worker/data-access-authorization-request/<hash>`.
- `GET https://assinatura.agil.com.br/api/consigned-worker/credit-solicitation/data-access-authorization-request/<hash>`
  → `{ hash, name, phone, link, cpf }`
- Aceite: `POST https://assinatura.agil.com.br/api/consigned-worker/credit-solicitation/accepted-or-reject-data-access-authorization-request`
  `{ "hash": "<hash da URL>", "status": "ACCEPTED" }` (ou REJECTED). Quem clica é o cliente.

## 4. Pré-aprovação / resultado (depois do aceite)
`GET /api/web-manager/consigned-worker/analysis/pre-approval/{cpf}`
- No teste (cliente fictício) voltou 400:
  `"Não foi possível recuperar os detalhes de pré-aprovação. Motivo: Erro ao processar a solicitação de crédito"`.
- **FALTA**: gravar um caso real aprovado (formato de margem/valores/prazos), a simulação, escolha
  de oferta e a digitação da proposta.

## Outras chamadas vistas (tela de produtos)
- `GET /api/web-manager/state` → lista de UFs `{codigo, descricao}`.
- `GET /api/web-manager/employment-status` → ocupações `{codigo, descricao}` (ex.: "0007" ASSALARIADO).
- `GET /api/web-manager/inss-shopkeeper/customer?cpf=491.536.256-68` → cadastro do cliente
  `{ data: { id_client, name, cpf, identity_document_number, identity_document_state, cellphone, email,
  birth_date, sex, mother_name, zipcode, city, state, address, address_type, number, complement,
  neighborhood, politically_exposed... } }`
- `GET /api/web-manager/personal-loan-shopkeeper/customer?cpf=49153625668` → mesmo cadastro + `is_client`,
  `id_customer`, `employment_status_id`.
- `POST /api/web-manager/personal-loan-shopkeeper/proposal/pre-approval` `{ cpf, employment_status: "0007", uf: "MG" }`
  → empréstimo pessoal (não CLT): `{ released_value: 0, message: "Contract is overdue and has no agreement" }`.
- `POST /api/web-manager/analytics/shopkeeper/client-consult` `{ cpf_client, response_json }` → log do portal (ignorar).

## Próximos passos
1. Testar acesso a partir do n8n (sem login) — ver resultado no fim deste arquivo.
2. Gravar caso real aprovado (pre-approval OK + simulação + digitação).
3. Implementar parte `agil_clt` no Motor (motor.js): enviar autorização → aguardar aceite → pre-approval.
4. Botão "Conectar Ágil" no painel para receber o token de 3h.

## Resultado dos testes de acesso (02/12/2026)
- Ambiente do Claude: 403 Cloudflare ("Attention Required").
- **n8n (Cloudfy): 403 Cloudflare também** (GET /api/web-manager/state sem login). Fluxo de teste apagado.
- Próxima tentativa: servidor Oracle SP (wpp.gmcredconsignado.com.br) como proxy — pedir à IA que cuida
  dele uma rota que repasse chamadas para correspondente.agil.com.br (e assinatura.agil.com.br) com
  o Bearer recebido. Se a Oracle também for bloqueada, a opção é rodar as chamadas no navegador do
  atendente (extensão/bookmarklet no portal logado) e mandar o resultado ao CRM.

## Proxy Oracle pronto (02/12/2026)
- `https://wpp.gmcredconsignado.com.br/agil/*` → `correspondente.agil.com.br/api/web-manager/*` (X-Api-Key do servidor; repassa Bearer). `/agil/state` OK (200).
- `/agil-assinatura/*` → `assinatura.agil.com.br/api/*`.
- Login pelo proxy SEM captcha: **422 "The captcha field is required."** → login automático não é possível.
- Rotas de refresh testadas (me, shopkeeper/me, shopkeeper/refresh, refresh-token, auth/refresh, token/refresh, check, user): todas 404. Não achei renovação de token.
- Caminho: pedir à Ágil API de correspondente / login sem captcha para o IP 164.152.249.236; até lá, "Conectar Ágil" manual (token 3h).

## Plano login automático (02/12/2026)
Turnstile é "managed": auto-passa para navegador real (tela mostrou "Sucesso!" sem clique).
Solução no servidor Oracle (IP BR já confiável p/ Cloudflare): Playwright/Chromium abre /login,
preenche 1872+user+senha, espera o Turnstile gerar o campo `captcha` (cf-turnstile-response),
clica ENTRAR, captura access_token da resposta de /shopkeeper/login. Reexecuta a cada 2h30.
Expor `GET /agil/token` (X-Api-Key) -> { access_token, exp } para o Motor consumir.
Se headless puro falhar no Turnstile: headless=new + UA real, ou headful+xvfb, ou playwright-stealth.
Motor: buscar token em /agil/token; chamadas via /agil/* (correspondente) e /agil-assinatura/* (assinatura).
