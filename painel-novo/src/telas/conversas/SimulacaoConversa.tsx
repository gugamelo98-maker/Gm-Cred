import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Copy, ExternalLink, Loader2, RotateCcw, Send, Trophy, X } from 'lucide-react';
import { painel, type RegrasComissao } from '@/api/painel';
import { dadosPost } from '@/api/aoVivo';
import { motor, PARTES, PENDENTE, type ConsultaMotor, type OfertaMotor, type Parte, type ParteId } from '@/api/motor';
import { Digitacao } from '@/telas/motor/Motor';
import { brl, dataHora } from '@/util/formato';

const texto = (produto: 'CLT' | 'FGTS', o: OfertaMotor) =>
  produto === 'CLT' ? `${o.prazo}x de ${brl(o.parcela ?? 0)}\nValor liberado: ${brl(o.valor)}` : `Valor liberado: ${brl(o.valor)}`;

function Copiar({ t }: { t: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="shrink-0 p-1 text-apagado hover:text-texto" title="Copiar para mandar ao cliente" aria-label="Copiar"
      onClick={() => navigator.clipboard?.writeText(t).then(() => { setOk(true); setTimeout(() => setOk(false), 1200); })}>
      {ok ? <CheckCircle2 size={14} className="text-green-600" /> : <Copy size={14} />}
    </button>
  );
}

/** ofertas aprovadas de um banco (uma por tabela+prazo): a que mais comissiona primeiro */
function melhores(p: Parte | undefined) {
  const vis = new Set<string>();
  return [...(p?.ofertas ?? [])].sort((a, b) => (b.comissao ?? -1) - (a.comissao ?? -1) || b.valor - a.valor).filter(o => {
    const k = o.tabela + '|' + o.prazo; if (vis.has(k)) return false; vis.add(k); return true;
  }).slice(0, 4);
}

/** Painel lateral da conversa: última simulação do Motor desse CPF (sem sair da conversa). */
export default function SimulacaoConversa({ cpf, clienteId, admin, fechar }: { cpf: string; clienteId: string; admin: boolean; fechar: () => void }) {
  const [c, setC] = useState<ConsultaMotor | null>(null);
  const [em, setEm] = useState<string | null>(null);
  const [estado, setEstado] = useState<'carregando' | 'nada' | 'ok' | 'erro'>('carregando');
  const [erro, setErro] = useState('');
  const [rodando, setRodando] = useState(false);
  const [alvo, setAlvo] = useState<{ parte: ParteId; oferta: OfertaMotor } | null>(null);
  const rodada = useRef(0);
  // colaborador vê a comissão DELE (% sobre o que a GM Cred recebe), igual ao Motor
  const [regras, setRegras] = useState<RegrasComissao | null>(null);
  useEffect(() => { if (!admin) painel.eu().then(r => setRegras(r.comissao)).catch(() => {}); }, [admin]);
  const com = (produto: 'CLT' | 'FGTS', o: OfertaMotor) => {
    if (o.comissao == null) return null;
    if (admin) return o.comissao;
    const pct = produto === 'CLT' ? regras?.clt?.[0]?.pct ?? 30 : regras?.fgts ?? 35;
    return Math.round(o.comissao * pct) / 100;
  };

  async function acompanhar(primeira: Promise<ConsultaMotor>) {
    const minha = ++rodada.current;
    setRodando(true); setErro('');
    try {
      let x = await primeira;
      if (minha !== rodada.current) return;
      setC(x); setEstado('ok');
      const ini = Date.now();
      while (x.pendentes > 0 && Date.now() - ini < 6 * 60_000) {
        await new Promise(r => setTimeout(r, 3500));
        if (minha !== rodada.current) return;
        x = await motor.atualizar(x.id);
        if (minha !== rodada.current) return;
        setC(x);
      }
    } catch (e) {
      if (minha === rodada.current) { setErro((e as Error).message); setEstado(s => (s === 'carregando' ? 'erro' : s)); }
    } finally { if (minha === rodada.current) setRodando(false); }
  }

  useEffect(() => {
    setC(null); setEstado('carregando'); setErro('');
    const minha = ++rodada.current;
    dadosPost<{ id: number | null; em: string | null }>('motor_ultima', { cpf, dias: 365 })
      .then(r => {
        if (minha !== rodada.current) return;
        setEm(r.em);
        if (r.id) acompanhar(motor.atualizar(r.id)); else setEstado('nada');
      })
      .catch(e => { if (minha === rodada.current) { setErro((e as Error).message); setEstado('erro'); } });
    return () => { rodada.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpf]);

  const consultar = () => { setEm(new Date().toISOString()); acompanhar(motor.consultar(cpf)); };

  return (
    <aside className="absolute inset-0 z-20 flex flex-col border-l border-borda bg-cartao xl:static xl:w-[360px] xl:shrink-0">
      <header className="flex items-center gap-2 border-b border-borda px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">Simulação</div>
          <div className="truncate text-xs text-apagado">{em ? `consulta de ${dataHora(em)}` : 'Motor de crédito'}</div>
        </div>
        {rodando && <Loader2 size={16} className="animate-spin text-apagado" />}
        <button className="bt bt-sm" onClick={consultar} disabled={rodando} title="Consultar de novo em todos os bancos"><RotateCcw size={14} /> Nova</button>
        <button className="rounded p-1 text-apagado hover:text-texto" onClick={fechar} aria-label="Fechar"><X size={18} /></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-3 text-sm">
        {estado === 'carregando' && <div className="py-10 text-center text-apagado">Carregando…</div>}
        {estado === 'erro' && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{erro}</div>}
        {estado === 'nada' && (
          <div className="py-8 text-center text-apagado">
            Esse CPF ainda não foi consultado.
            <div className="mt-3"><button className="bt bt-pri" onClick={consultar} disabled={rodando}>Consultar agora</button></div>
          </div>
        )}
        {estado === 'ok' && c && (
          <div className="space-y-3">
            {erro && <div className="text-xs text-red-600">{erro}</div>}
            {(() => {
              const aprovados = PARTES.filter(info => (c.partes[info.id]?.ofertas ?? []).length > 0);
              const consultando = PARTES.filter(info => { const p = c.partes[info.id]; return p && PENDENTE.includes(p.situacao); });
              const top = aprovados.flatMap(info => (c.partes[info.id]?.ofertas ?? []).map(o => ({ info, o, v: com(info.produto, o) })))
                .filter(x => x.v != null).sort((a, b) => (b.v ?? 0) - (a.v ?? 0))[0];
              const linha = (info: (typeof PARTES)[number], o: OfertaMotor, destaque = false) => {
                const v = com(info.produto, o);
                return (
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <div className={'num font-semibold' + (destaque ? ' text-base' : '')}>{brl(o.valor)}{info.produto === 'CLT' && o.parcela ? <span className="font-normal text-apagado"> · {o.prazo}x {brl(o.parcela)}</span> : null}</div>
                      <div className="truncate text-xs text-apagado">{o.tabela}{o.banco && o.banco.toUpperCase() !== info.banco.toUpperCase() ? ` · ${o.banco}` : ''}</div>
                      <div className="num text-xs font-medium text-green-700 dark:text-green-400">{v != null ? `${admin ? 'Comissão' : 'Sua comissão'} ${brl(v)}` : 'comissão não cadastrada'}</div>
                    </div>
                    <Copiar t={texto(info.produto, o)} />
                    <button className={'bt bt-sm' + (destaque ? ' bt-pri' : '')} onClick={() => setAlvo({ parte: info.id, oferta: o })} title="Digitar a proposta com essa oferta"><Send size={12} /> Digitar</button>
                  </div>
                );
              };
              return (
                <>
                  {top && (
                    <div className="rounded-lg border-2 border-green-500/60 bg-green-50 p-3 dark:bg-green-950/30">
                      <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-green-700 dark:text-green-400"><Trophy size={13} /> Melhor comissão · {top.info.banco} {top.info.produto}</div>
                      {linha(top.info, top.o, true)}
                    </div>
                  )}
                  {aprovados.map(info => {
                    const p = c.partes[info.id];
                    return (
                      <div key={info.id} className="rounded-lg border border-borda">
                        <div className="flex items-center justify-between gap-2 border-b border-borda px-3 py-1.5">
                          <span className="font-medium">{info.banco} {info.produto}</span>
                          {info.produto === 'CLT' && p?.margem != null && p.margem > 0 && <span className="num text-xs text-apagado">margem {brl(p.margem)}</span>}
                        </div>
                        <ul className="divide-y divide-borda">
                          {melhores(p).map((o, i) => <li key={i} className="px-3 py-1.5">{linha(info, o)}</li>)}
                        </ul>
                      </div>
                    );
                  })}
                  {consultando.length > 0 && <div className="flex items-center gap-1 text-xs text-apagado"><Loader2 size={12} className="animate-spin" /> Ainda consultando: {consultando.map(i => `${i.banco} ${i.produto}`).join(', ')}</div>}
                  {!aprovados.length && !consultando.length && <div className="py-6 text-center text-apagado">Nenhum banco aprovou nesta consulta.<div className="mt-1 text-xs">O motivo está na ficha do cliente.</div></div>}
                </>
              );
            })()}
          </div>
        )}
      </div>

      <footer className="border-t border-borda p-3">
        <Link className="bt w-full justify-center" to={`/motor?cpf=${cpf}&c=${clienteId}`}><ExternalLink size={14} /> Abrir no Motor (mudar parcela ou prazo)</Link>
      </footer>
      {c && alvo && <Digitacao consulta={c} alvo={alvo} fechar={() => setAlvo(null)} />}
    </aside>
  );
}
