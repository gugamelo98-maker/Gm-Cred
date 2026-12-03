import { sessao } from '@/api/motor';

const N8N = (import.meta.env.VITE_N8N_WEBHOOK as string | undefined) || 'https://rarelookingorca-n8n.cloudfy.live/webhook';
const WH = N8N + '/hig-disparo';

export interface CampanhaHig {
  id: number; status: 'ativo' | 'pausado' | string; numeros: string[];
  intervalo_min: number; hora_inicio: number; hora_fim: number; texto: string; extra?: ExtraHig;
}
export interface BotaoHig { tipo: 'link' | 'resposta'; texto: string; url?: string }
export interface ExtraHig { imagem?: string; rodape?: string; botoes?: BotaoHig[] }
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
  salvar: (d: Partial<Pick<CampanhaHig, 'numeros' | 'intervalo_min' | 'hora_inicio' | 'hora_fim' | 'texto' | 'extra'>>) => chamar('disparo_salvar', d),
  ligar: () => chamar('disparo_ligar'),
  pausar: () => chamar('disparo_pausar'),
  /** mesma rota de imagem do Disparos: devolve a URL pública da imagem */
  imagem: async (base64Jpeg: string): Promise<string> => {
    const r = await fetch(N8N + '/escritorio/campanha', { method: 'POST', body: new URLSearchParams({ k: sessao.ler(), acao: 'imagem', dados: base64Jpeg }) });
    const j = await r.json() as { imagem_url?: string; erro?: string };
    if (!j.imagem_url) throw new Error(j.erro || 'não consegui enviar a imagem');
    return j.imagem_url;
  },
};
