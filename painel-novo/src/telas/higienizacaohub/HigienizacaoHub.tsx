import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, Loader2, Pause, Play, Square, Zap } from 'lucide-react';
import { Etiqueta, Kpi, Titulo } from '@/componentes/ui';
import { brl, fmtCpf, fmtTel } from '@/util/formato';
import { hubHig, type ResultadoHig, type StatusFila } from '@/api/higienizacaoHub';

const LOTE_HUB = 100;
const POLL_MS = 8000;

function tokenAgil(): string {
  try { return JSON.parse(localStorage.getItem('gm_agil_token') || 'null') ?? ''; } catch { return ''; }
}

type Fase = 'idle' | 'extraindo' | 'higienizando' | 'concluido' | 'pausado' | 'encerrado';

const STATUS_LABEL: Record<ResultadoHig['status'], { txt: string; cor: 'verde' | 'amarelo' | 'cinza' | 'vermelho' }> = {
  com_margem:   { txt: 'Com margem',    cor: 'verde'    },
  sem_margem:   { txt: 'Sem margem',    cor: 'amarelo'  },
  sem_cadastro: { txt: 'Sem cadastro',  cor: 'cinza'    },
  erro:         { txt: 'Erro',          cor: 'vermelho' },
};

export default function HigienizacaoHub() {
  const [fase, setFase]       = useState<Fase>('idle');
  const [status, setStatus]   = useState<StatusFila | null>(null);
  const [erro, setErro]       = useState<string | null>(null);
  const [tokenExp, setTokenExp] = useState(false);
  const [lote, setLote]       = useState<string | null>(null);
  const timerRef              = useRef<ReturnType<typeof setTimeout> | null>(null);

  // retoma lote em andamento ao montar
  useEffect(() => {
    hubHig.status().then(s => {
      if (!s) return;
      setLote(s.lote);
      setStatus(s);
      if (s.estado === 'rodando') { setFase('higienizando'); agendar(s.lote); }
      else if (s.estado === 'pausado') setFase('pausado');
      else if (s.estado === 'concluido' || s.estado === 'encerrado') setFase(s.estado);
    }).catch(() => {});
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  function agendar(id: string) {
    timerRef.current = setTimeout(() => poll(id), POLL_MS);
  }

  async function poll(id: string) {
    try {
      const s = await hubHig.status(id);
      if (!s) return;
      setStatus(s);
      if (s.token_agil_expirado) setTokenExp(true);
      if (s.estado === 'rodando') {
        setFase('higienizando');
        agendar(id);
      } else if (s.estado === 'pausado') {
        setFase('pausado');
      } else {
        setFase(s.estado as Fase);
      }
    } catch { agendar(id); }
  }

  async function iniciar() {
    setErro(null);
    setTokenExp(false);
    setFase('extraindo');
    setStatus(null);
    try {
      const ext = await hubHig.extrair(LOTE_HUB);
      if (!ext.success || !ext.leads.length) throw new Error(ext.error ?? 'Nenhum lead retornou do Hub');

      const cpfs = ext.leads.map(l => l.cpf.replace(/\D/g, ''));
      const fila = await hubHig.criarFila(cpfs);
      if (!fila.ok) throw new Error(fila.erro ?? 'Falha ao criar fila');

      setLote(fila.lote);
      setFase('higienizando');
      agendar(fila.lote);
    } catch (e) {
      setErro((e as Error).message);
      setFase('idle');
    }
  }

  async function pausar() {
    if (!lote) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    const s = await hubHig.pausar(lote).catch(() => null);
    if (s) setStatus(s);
    setFase('pausado');
  }

  async function retomar() {
    if (!lote) return;
    setTokenExp(false);
    const s = await hubHig.retomar(lote).catch(() => null);
    if (s) setStatus(s);
    setFase('higienizando');
    agendar(lote);
  }

  async function parar() {
    if (!lote) return;
    if (!confirm('Encerrar a higienização? CPFs na fila serão descartados.')) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    const s = await hubHig.parar(lote).catch(() => null);
    if (s) setStatus(s);
    setFase('encerrado');
  }

  const rodando = fase === 'higienizando';
  const ativo   = rodando || fase === 'pausado';
  const com     = status?.com_margem ?? 0;
  const proc    = status?.processados ?? 0;
  const total   = status?.total ?? 0;
  const semTel  = status?.sem_telefone ?? 0;
  const pct     = total ? Math.round((proc / total) * 100) : 0;

  const comMargem  = status?.resultados.filter(r => r.status === 'com_margem') ?? [];
  const semContato = status?.resultados.filter(r => r.status === 'com_margem' && !r.telefone_agil) ?? [];

  return (
    <div>
      <Titulo
        titulo="Higienização Hub"
        sub={`Extrai ${LOTE_HUB} leads do Hub Crédito, higieniza no Motor e busca telefone no Ágil`}
        acoes={
          fase === 'idle' || fase === 'concluido' || fase === 'encerrado' ? (
            <button className="bt bt-pri flex items-center gap-2" onClick={iniciar}>
              <Zap size={15} /> Iniciar higienização
            </button>
          ) : ativo ? (
            <div className="flex gap-2">
              {rodando
                ? <button className="bt flex items-center gap-2" onClick={pausar}><Pause size={14} /> Pausar</button>
                : <button className="bt bt-pri flex items-center gap-2" onClick={retomar}><Play size={14} /> Retomar</button>
              }
              <button className="bt flex items-center gap-2 text-red-500" onClick={parar}><Square size={14} /> Parar</button>
            </div>
          ) : fase === 'extraindo' ? (
            <span className="flex items-center gap-2 text-sm text-apagado"><Loader2 size={14} className="animate-spin" /> Extraindo do Hub…</span>
          ) : null
        }
      />

      {/* Token Ágil expirado */}
      {tokenExp && (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-300/40 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="text-sm text-amber-800 dark:text-amber-200">
            <span className="font-semibold">Token do Ágil expirou.</span> A higienização está pausada.{' '}
            Reconecte o Ágil (botão no canto inferior esquerdo) e clique em <strong>Retomar</strong>.
          </div>
        </div>
      )}

      {/* Erro */}
      {erro && (
        <div className="mb-4 rounded-lg border border-red-300/40 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {erro}
        </div>
      )}

      {/* KPIs */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi rotulo="Processados" valor={proc} detalhe={total ? `de ${total}` : '—'} />
        <Kpi rotulo="Com margem" valor={com} detalhe={proc ? `${Math.round((com / proc) * 100)}% aprovação` : '—'} destaque />
        <Kpi rotulo="Sem telefone" valor={semTel} detalhe="vai para Leads sem contato" />
        <Kpi rotulo="Progresso" valor={`${pct}%`} detalhe={
          fase === 'higienizando' ? 'em andamento' :
          fase === 'pausado'      ? 'pausado' :
          fase === 'concluido'    ? 'concluído' :
          fase === 'encerrado'    ? 'encerrado' : '—'
        } />
      </div>

      {/* Barra de progresso */}
      {ativo || fase === 'concluido' || fase === 'encerrado' ? (
        <div className="mb-5">
          <div className="mb-1 flex items-center justify-between text-xs text-apagado">
            <span>
              {rodando && <span className="inline-flex items-center gap-1"><Loader2 size={11} className="animate-spin" /> Higienizando…</span>}
              {fase === 'pausado'   && 'Pausado'}
              {fase === 'concluido' && <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400"><CheckCircle size={11} /> Concluído</span>}
              {fase === 'encerrado' && 'Encerrado'}
            </span>
            <span>{proc}/{total} CPFs</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-fundo">
            <div
              className="h-full rounded-full bg-marca transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      ) : null}

      {/* Tabela com margem + telefone */}
      {comMargem.length > 0 && (
        <div className="cartao mb-5 overflow-hidden">
          <div className="border-b border-borda px-4 py-3 font-medium">Com margem ({comMargem.length})</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-borda bg-fundo text-xs font-medium text-apagado">
                  <th className="px-4 py-2 text-left">CPF</th>
                  <th className="px-4 py-2 text-left">Nome</th>
                  <th className="px-4 py-2 text-left">Banco</th>
                  <th className="px-4 py-2 text-right">Valor</th>
                  <th className="px-4 py-2 text-right">Parcela</th>
                  <th className="px-4 py-2 text-right">Comissão</th>
                  <th className="px-4 py-2 text-left">Telefone</th>
                </tr>
              </thead>
              <tbody>
                {comMargem.map(r => (
                  <tr key={r.cpf} className="border-b border-borda/50 last:border-0 hover:bg-fundo/50">
                    <td className="px-4 py-2 font-mono text-xs text-apagado">{fmtCpf(r.cpf)}</td>
                    <td className="px-4 py-2">{r.nome ?? '—'}</td>
                    <td className="px-4 py-2">{r.banco_escolhido ?? '—'}</td>
                    <td className="px-4 py-2 text-right font-medium text-green-600 dark:text-green-400">{r.valor_liberado ? brl(r.valor_liberado) : '—'}</td>
                    <td className="px-4 py-2 text-right">{r.parcela ? brl(r.parcela) : '—'}</td>
                    <td className="px-4 py-2 text-right">{r.comissao ? brl(r.comissao) : '—'}</td>
                    <td className="px-4 py-2">
                      {r.telefone_agil
                        ? <span className="text-green-600 dark:text-green-400">{fmtTel(r.telefone_agil)}</span>
                        : <Etiqueta cor="cinza">sem contato</Etiqueta>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Leads sem contato */}
      {semContato.length > 0 && (
        <div className="cartao overflow-hidden">
          <div className="border-b border-borda px-4 py-3 font-medium text-apagado">
            Leads sem contato ({semContato.length}) — com margem mas sem telefone no Ágil
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-borda bg-fundo text-xs font-medium text-apagado">
                  <th className="px-4 py-2 text-left">CPF</th>
                  <th className="px-4 py-2 text-left">Nome</th>
                  <th className="px-4 py-2 text-left">Banco</th>
                  <th className="px-4 py-2 text-right">Valor</th>
                  <th className="px-4 py-2 text-right">Comissão</th>
                </tr>
              </thead>
              <tbody>
                {semContato.map(r => (
                  <tr key={r.cpf} className="border-b border-borda/50 last:border-0 hover:bg-fundo/50">
                    <td className="px-4 py-2 font-mono text-xs text-apagado">{fmtCpf(r.cpf)}</td>
                    <td className="px-4 py-2">{r.nome ?? '—'}</td>
                    <td className="px-4 py-2">{r.banco_escolhido ?? '—'}</td>
                    <td className="px-4 py-2 text-right font-medium text-green-600 dark:text-green-400">{r.valor_liberado ? brl(r.valor_liberado) : '—'}</td>
                    <td className="px-4 py-2 text-right">{r.comissao ? brl(r.comissao) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Estado vazio */}
      {fase === 'idle' && !status && (
        <div className="cartao py-12 text-center text-apagado">
          <Zap size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Clique em <strong>Iniciar higienização</strong> para extrair {LOTE_HUB} leads do Hub e higienizar.</p>
        </div>
      )}
    </div>
  );
}
