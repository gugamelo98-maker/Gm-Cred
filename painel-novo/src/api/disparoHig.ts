import { sessao } from '@/api/motor';

const N8N = (import.meta.env.VITE_N8N_WEBHOOK as string | undefined) || 'https://rarelookingorca-n8n.cloudfy.live/webhook';
const WH = N8N + '/hig-disparo';

export interface CampanhaHig {
  id: number; status: 'ativo' | 'pausado' | string; numeros: string[];
  intervalo_min: number; hora_inicio: number; hora_fim: number; texto: string;
}
export interface NumeroWpp { nome: string; numero: string | null; perfil: string | null; estado: string; funcao: string | null }
export interface ContatoHig {
  nome: string; telefone: string; cpf: string | null; valor: number | null; status: 'na_fila' | 'enviado' | 'removido' | string;
  erro: string | null; instancia: string | null; enviado_em: string | null; respondeu: boolean;
}
export interface EstadoDisparoHig {
  ok: boolean; erro?: string;
  campanha: CampanhaHig; numeros: NumeroWpp[];
  fila: { na_fila: number; enviadas_hoje: number; enviadas: number; removidos: number; responderam: number };
  contatos: ContatoHig[];
}

async function chamar(acao: string, dados?: object): Promise<EstadoDisparoHig> {
  const r = await fetch(WH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: sessao.ler(), acao, dados }) });
  if (!r.ok) throw new Error('O servidor respondeu ' + r.status);
  const j = JSON.parse((await r.text()) || '{}') as EstadoDisparoHig;
  if (!j.ok) throw new Error(j.erro || 'Não foi possível carregar.');
  return j;
}

export const disparoHig = {
  estado: () => chamar('disparo'),
  salvar: (d: Partial<Pick<CampanhaHig, 'numeros' | 'intervalo_min' | 'hora_inicio' | 'hora_fim' | 'texto'>>) => chamar('disparo_salvar', d),
  ligar: () => chamar('disparo_ligar'),
  pausar: () => chamar('disparo_pausar'),
};
