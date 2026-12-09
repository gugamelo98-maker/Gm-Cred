# Mapa de migrações (nomes verificados, schemas não verificados)
## focused-euler: db/
- CRM: 023_crm_clientes.sql, 031_finalizado_etiquetas.sql, 041_conversas_finalizar_lido.sql.
- Financeiro: 002_comissao_e_meta.sql, 028_financeiro.sql.
- WhatsApp: 049_waha.sql, 066_api_oficial.sql, 085_conversas_envio_waha.sql.
- FGTS: 092_lotus_fgts_teste.sql, 096_lotus_fgts_fila.sql, 098_hub_fgts_na_fila_lotus.sql, 099_ana_fgts_hub.sql.
- Unno: 101_unno_ana.sql, 102_banco_escolhido_unno.sql.
## laughing-davinci: painel-novo/backend/
- Motor: 104_motor_comissao.sql, 105_motor_estrutura.sql, 106_motor_digitacao.sql, 117_motor_historico.sql, 118_motor_simular_parcela.sql, 132_motor_ultima.sql, 146_motor_reconsultar.sql.
- Usuários/comissões: 107_painel_usuarios.sql, 108_comissoes.sql, 121_usuario_pix.sql, 143_comissao_so_vendedor.sql.
- BI: 111_bi_bancos.sql, 112_bi_detalhe.sql, 147_bi_propostas_reais.sql.
- Leads: 116_lp_lead.sql, 122_lp_auto.sql, 124_lp_duplicados.sql, 133_lp_origens.sql, 134_leads_frios.sql, 145_lp_9_meses.sql.
- Bancos: 130_termo_hub_refazer.sql, 149_vinculo_unno.sql.
- CPF/conversa: 150_cpf_conversa_cliente_motor.sql.
- Recusas: 151_tempo_casa_motivo_recusa.sql.
Não executar migrações para indexar; não presumir que foram aplicadas em produção.
