-- 151 · Tempo de casa, contratos ativos e motivo da recusa no cadastro.
-- credito.leads: + contratos_ativos int, motivo_recusa text, motivo_recusa_em timestamptz.
-- credito.motivo_recusa_de(partes): texto "Banco: motivo" por linha das partes recusadas (sem margem, sem oferta, erro...).
-- Gatilho motor_nasc: grava contratos_ativos (vínculo Unno) e motivo_recusa (última consulta) no lead do CPF.
-- credito.vinculo_da_margem(json da margem Unno) → { vinculo_tentado, vinculo } (usado pelo fluxo temporário que releu
--   as consultas antigas da Unno, só GET /margin, sem consulta nova).
-- painel_cliente devolve contratosAtivos, motivoRecusa, motivoRecusaEm. Nova aba "Tempo de casa" (/tempo-de-casa):
-- colunas <3, 3–5, 6–8 e 9+ meses de admissão. Ficha mostra contratos ativos e o quadro "Motivo da recusa".

-- Motivo da recusa resumido: credito.motivo_curto(texto) → "sem autorização", "sem margem" (inclui custos > valor, sem saldo,
-- termo da HUB), "menos de 3 meses de carteira", "limite de contratos ativos atingido", "empresa fora da política do banco",
-- "sem adesão ao saque-aniversário", "sem vínculo CLT elegível", "sem oferta", "erro na consulta (consultar de novo)".
-- FGTS: um motivo por bancarizadora; se todas iguais, uma frase só ("V8 FGTS: sem autorização").

-- Motivo da Unno CLT por bancarizadora: credito.motivos_unno_da_app(json da solicitação) → detalhe [{banco, situacao, motivo}]
-- a partir de quotes[].reason (status ≠ COMPLETED/PENDING) e offers[].rejection_reason. Motor (motor.js motivosUnno) grava
-- partes.unno_clt.detalhe quando não vem oferta. Ficha: motivo fechado em "Ver motivo da recusa" (abre ao clicar).
