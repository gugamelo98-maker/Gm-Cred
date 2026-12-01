import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useDados } from '@/estado/Dados';
import type { Cliente } from '@/api/tipos';
import { Titulo } from '@/componentes/ui';
import { brl } from '@/util/formato';
import { ETAPAS } from '@/util/rotulos';
import Ficha, { nomeAtendente } from '@/telas/clientes/Ficha';
import { clientesVisiveis } from '@/util/permissoes';

/** meses completos entre a data (AAAA-MM-DD) e hoje */
export function mesesDesde(d: string): number {
  const [y, m, dd] = d.slice(0, 10).split('-').map(Number);
  const h = new Date();
  return Math.max(0, (h.getFullYear() - y) * 12 + (h.getMonth() + 1 - m) - (h.getDate() < dd ? 1 : 0));
}
export function tempoTexto(meses: number): string {
  const a = Math.floor(meses / 12), r = meses % 12;
  return a ? `${a} ${a === 1 ? 'ano' : 'anos'}${r ? ` e ${r} ${r === 1 ? 'mês' : 'meses'}` : ''}` : `${r} ${r === 1 ? 'mês' : 'meses'}`;
}

const FAIXAS: { id: string; nome: string; desc: string; de: number; ate: number }[] = [
  { id: 'f0', nome: 'Menos de 3 meses', desc: 'carteira muito recente', de: 0, ate: 2 },
  { id: 'f3', nome: '3 a 5 meses', desc: 'poucos bancos aceitam', de: 3, ate: 5 },
  { id: 'f6', nome: '6 a 8 meses', desc: 'quase lá', de: 6, ate: 8 },
  { id: 'f9', nome: '9 meses ou mais', desc: 'perfil ideal', de: 9, ate: 100000 },
];
const POR_COLUNA = 40;

function Cartao({ c, meses, abrir }: { c: Cliente; meses: number; abrir: () => void }) {
  const { estado } = useDados();
  const etapa = ETAPAS.find(e => e.id === c.etapa)?.nome;
  return (
    <button className="cartao p-3 text-left shadow-sm hover:ring-2 hover:ring-marca" onClick={abrir}>
      <div className="truncate text-sm font-medium">{c.nome}</div>
      <div className="mt-0.5 text-xs font-semibold text-marca">{tempoTexto(meses)} na empresa</div>
      {c.empresa && <div className="truncate text-xs text-apagado">{c.empresa}</div>}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-suave">
        {c.margem != null && <span className="num font-medium text-texto">margem {brl(c.margem)}</span>}
        {c.contratosAtivos != null && <span>{c.contratosAtivos} {c.contratosAtivos === 1 ? 'contrato ativo' : 'contratos ativos'}</span>}
        {c.responsavel && <span>👤 {nomeAtendente(c.responsavel, estado!.usuarios).split(' ')[0]}</span>}
      </div>
      {c.motivoRecusa && <div className="mt-1 line-clamp-2 text-xs text-red-700 dark:text-red-400" title={c.motivoRecusa}>{c.motivoRecusa.split('\n')[0]}</div>}
      {etapa && <div className="mt-1 text-xs text-apagado">{etapa}</div>}
    </button>
  );
}

function Coluna({ nome, desc, itens, abrir }: { nome: string; desc: string; itens: { c: Cliente; meses: number }[]; abrir: (c: Cliente) => void }) {
  const [limite, setLimite] = useState(POR_COLUNA);
  return (
    <section aria-label={nome} className="flex w-[272px] shrink-0 flex-col rounded-xl border border-borda bg-fundo">
      <header className="px-3 pb-2 pt-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{nome}</h2>
          <span className="num rounded-full bg-cartao px-2 text-xs font-semibold text-suave">{itens.length}</span>
        </div>
        <p className="text-xs text-apagado">{desc}</p>
      </header>
      <div className="flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3" style={{ maxHeight: 'calc(100vh - 260px)' }}>
        {itens.slice(0, limite).map(x => <Cartao key={x.c.id} c={x.c} meses={x.meses} abrir={() => abrir(x.c)} />)}
        {itens.length > limite && <button className="bt bt-sm" onClick={() => setLimite(l => l + POR_COLUNA)}>Mostrar mais {Math.min(POR_COLUNA, itens.length - limite)}</button>}
        {!itens.length && <div className="rounded-lg border border-dashed border-borda p-4 text-center text-xs text-apagado">Nenhum cliente</div>}
      </div>
    </section>
  );
}

/** Clientes por tempo de casa no emprego atual (data de admissão que a Unno devolve na consulta). */
export default function TempoCasa() {
  const { estado, usuario } = useDados();
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<Cliente | null>(null);
  const [comPerdidos, setComPerdidos] = useState(true);
  const { cols, sem } = useMemo(() => {
    const q = busca.trim().toLowerCase(), qd = q.replace(/\D/g, '');
    const L = clientesVisiveis(estado!, usuario!).filter(c => (comPerdidos || c.etapa !== 'perdido')
      && (!q || c.nome.toLowerCase().includes(q) || (c.empresa ?? '').toLowerCase().includes(q) || (qd.length >= 3 && (c.telefone.includes(qd) || (c.cpf ?? '').includes(qd)))));
    const cols = FAIXAS.map(() => [] as { c: Cliente; meses: number }[]);
    let sem = 0;
    L.forEach(c => {
      if (!c.admissao) { sem++; return; }
      const meses = mesesDesde(c.admissao);
      const i = FAIXAS.findIndex(f => meses >= f.de && meses <= f.ate);
      if (i >= 0) cols[i].push({ c, meses });
    });
    cols.forEach(xs => xs.sort((a, b) => b.meses - a.meses));
    return { cols, sem };
  }, [estado, usuario, busca, comPerdidos]);
  return (
    <div>
      <Titulo titulo="Tempo de casa" sub="Clientes pelo tempo no emprego atual (data de admissão que a Unno informa na consulta). Clique para abrir a ficha." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-apagado" />
          <input className="campo w-64 pl-9" placeholder="Nome, empresa, telefone ou CPF" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Buscar cliente" />
        </div>
        <label className="flex items-center gap-2 text-sm text-suave"><input type="checkbox" checked={comPerdidos} onChange={e => setComPerdidos(e.target.checked)} /> Incluir finalizados sem venda</label>
        <span className="text-xs text-apagado">{sem} clientes ainda sem data de admissão (aparecem quando forem consultados na Unno)</span>
      </div>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
        {FAIXAS.map((f, i) => <Coluna key={f.id} nome={f.nome} desc={f.desc} itens={cols[i]} abrir={setAberto} />)}
      </div>
      <Ficha cliente={aberto} fechar={() => setAberto(null)} />
    </div>
  );
}
