const N8N = (import.meta.env.VITE_N8N_WEBHOOK as string | undefined) || 'https://rarelookingorca-n8n.cloudfy.live/webhook';

const WH_EXTRAIR  = N8N + '/hub-credito-leads';
const WH_FILA     = N8N + '/hub-hig-fila';
const WH_ATUAL    = N8N + '/hub-hig-atual';
const PROXY_AGIL  = 'https://wpp.gmcredconsignado.com.br/agil';

async function post<T>(url: string, body: object): Promise<T> {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const text = await r.text();
  if (!text.trim()) return null as T;
  return JSON.parse(text);
}

export interface LeadHub {
  cpf: string;
  nome: string;
  matricula: string;
  dataNascimento: string;
  dataAdmissao: string;
  valorLiberado: number;
  hubId: string;
  hubExpiracao: string;
}

export interface OfertaHig {
  banco: string;
  parte: string;
  valor: number | null;
  parcela: number | null;
  prazo: number | null;
  comissao: number | null;
}

export interface ResultadoHig {
  cpf: string;
  nome: string | null;
  status: 'com_margem' | 'sem_margem' | 'sem_cadastro' | 'erro' | 'aguardando';
  banco_escolhido: string | null;
  produto: 'CLT' | 'FGTS' | 'CLT + FGTS' | null;
  comissao: number | null;
  valor_liberado: number | null;
  parcela: number | null;
  prazo: number | null;
  telefone_agil: string | null;
  agil_consultado?: boolean;
  nome_mae?: string | null;
  nascimento?: string | null;
  empresa?: string | null;
  admissao?: string | null;
  salario?: number | null;
  erro: string | null;
  melhor_clt: OfertaHig | null;
  melhor_fgts: OfertaHig | null;
}

export interface LeadLeilao {
  cpf: string;
  nome: string | null;
  produto: 'CLT' | 'FGTS' | 'CLT + FGTS' | null;
  melhor_clt: OfertaHig | null;
  melhor_fgts: OfertaHig | null;
  agil_consultado: boolean | null;
  telefone_agil: string | null;
  nome_mae?: string | null;
  nascimento?: string | null;
  empresa?: string | null;
  admissao?: string | null;
  salario?: number | null;
  lote_id: string;
  data: string;
}

export interface StatusFila {
  lote: string;
  estado: 'rodando' | 'pausado' | 'concluido' | 'encerrado';
  total: number;
  processados: number;
  com_margem: number;
  sem_telefone: number;
  na_fila: number;
  aguardando?: number;
  resultados: ResultadoHig[];
  token_agil_expirado?: boolean;
}

export const hubHig = {
  extrair: (limite: number) =>
    post<{ success: boolean; leads: LeadHub[]; error?: string }>(WH_EXTRAIR, {
      source: 'painel_hig', limite,
    }),

  criarFila: (cpfs: string[]) =>
    post<{ ok: boolean; lote: string; total: number; erro?: string }>(WH_FILA, { acao: 'criar', cpfs }),

  /** sempre o lote que está sendo higienizado agora (a higienização é automática) */
  status: (_lote?: string) =>
    post<StatusFila | null>(WH_ATUAL, {}),

  pausar: (lote: string) =>
    post<StatusFila>(WH_FILA, { acao: 'pausar', lote }),

  retomar: (lote: string) =>
    post<StatusFila>(WH_FILA, { acao: 'retomar', lote }),

  parar: (lote: string) =>
    post<StatusFila>(WH_FILA, { acao: 'encerrar', lote }),

  leilao: () =>
    post<{ ok: boolean; sem_telefone: LeadLeilao[]; com_telefone: LeadLeilao[]; totais?: { extraidos: number; processados: number; com_saldo: number } } | null>(WH_FILA, { acao: 'leilao' }),

  buscarTelefoneAgil: async (cpf: string, token: string): Promise<string | null> => {
    try {
      const r = await fetch(`${PROXY_AGIL}/inss-shopkeeper/customer?cpf=${cpf}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.status === 401 || r.status === 403) throw new Error('token_expirado');
      if (!r.ok) return null;
      const d = await r.json();
      return (d?.data?.cellphone as string | undefined) ?? null;
    } catch (e) {
      if ((e as Error).message === 'token_expirado') throw e;
      return null;
    }
  },
};
