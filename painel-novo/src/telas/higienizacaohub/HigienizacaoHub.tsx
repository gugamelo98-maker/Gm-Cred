import { useEffect, useRef, useState } from 'react';
import { CheckCircle, Loader2, Pause, Play, Square, Zap } from 'lucide-react';
import { Etiqueta, Kpi, Titulo } from '@/componentes/ui';
import { brl, fmtCpf, fmtTel } from '@/util/formato';
import { Cadastro } from './Cadastro';
import { hubHig, type OfertaHig, type ResultadoHig, type StatusFila } from '@/api/higienizacaoHub';

const LOTE_HUB = 100;
// atualiza a cada 1 minuto (o processamento no n8n também anda de minuto em minuto)
const POLL_MS = 60000;
const CHAVE_LOTE = 'gm_hub_lote';

type Fase = 'carregando' | 'idle' | 'extraindo' | 'higienizando' | 'concluido' | 'pausado' | 'encerrado';

const espera = (ms: number) => new Promise(r => setTimeout(r, ms));

function Produto({ r }: { r: ResultadoHig }) {
  return (
    <span className="flex gap-1">
      {r.melhor_clt && <Etiqueta cor="azul">CLT</Etiqueta>}
      {r.melhor_fgts && <Etiqueta cor="roxo">FGTS</Etiqueta>}
    </span>
  );
}

function Oferta({ o }: { o: OfertaHig | null }) {
  if (!o) return <span className="text-apagado">—</span>;
  return (
    <div className="leading-tight">
      <div className="font-medium text-green-600 dark:text-green-400">{o.valor ? brl(o.valor) : '—'}</div>
      <div className="text-xs text-apagado">
        {o.banco}{o.parcela ? ` · ${brl(o.parcela)}` : ''}{o.prazo ? ` · ${o.prazo}x` : ''}{o.comissao ? ` · com. ${brl(o.comissao)}` : ''}
      </div>
    </div>
  );
}

function faseDe(s: StatusFila): Fase {
  if (s.estado === 'rodando') return 'higienizando';
  return s.estado;
}

export default function HigienizacaoHub() {
  const [fase, setFase]     = useState<Fase>('carregando');
  const [status, setStatus] = useState<StatusFila | null>(null);
  const [erro, setErro]     = useState<string | null>(null);
  const [lote, setLote]     = useState<string | null>(null);
  const timerRef            = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef               = useRef<string | null>(null);

  // ao voltar para a aba com a higienização rodando, atualiza na hora
  useEffect(() => {
    const ver = () => {
      if (!document.hidden && timerRef.current && idRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
        void poll(idRef.current);
      }
    };
    document.addEventListener('visibilitychange', ver);
    return () => document.removeEventListener('visibilitychange', ver);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const vivoRef             = useRef(true);

  // sem lote salvo, o n8n devolve o último lote do banco: sair da aba não perde nada
  useEffect(() => {
    vivoRef.current = true;
    const salvo = (() => { try { return localStorage.getItem(CHAVE_LOTE) || undefined; } catch { return undefined; } })();
    (async () => {
      for (let i = 0; i < 4 && vivoRef.current; i++) {
        try {
          const s = await hubHig.status(salvo);
          if (!vivoRef.current) return;
          if (!s) { setFase('idle'); return; }
          aplicar(s);
          return;
        } catch {
          await espera(3000);
        }
      }
      if (vivoRef.current) { setFase('idle'); setErro('Não consegui carregar a última higienização. Atualize a página.'); }
    })();
    return () => { vivoRef.current = false; if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  function aplicar(s: StatusFila) {
    setLote(s.lote);
    setStatus(s);
    try { localStorage.setItem(CHAVE_LOTE, s.lote); } catch { /* ignora */ }
    const f = faseDe(s);
    setFase(f);
    // automático: segue consultando para mostrar o próximo lote quando este acabar
    agendar(s.lote);
  }

  function agendar(id: string) {
    idRef.current = id;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => poll(id), POLL_MS);
  }

  async function poll(id: string) {
    if (!vivoRef.current) return;
    // aba escondida: não consulta o n8n; volta a consultar quando a aba aparecer
    if (typeof document !== 'undefined' && document.hidden) { agendar(id); return; }
    try {
      const s = await hubHig.status(id);
      if (!vivoRef.current) return;
      if (s) aplicar(s); else agendar(id);
    } catch { agendar(id); }
  }

  async function iniciar() {
    setErro(null);
    setFase('extraindo');
    setStatus(null);
    try {
      const ext = await hubHig.extrair(LOTE_HUB);
      if (!ext || !ext.success || !ext.leads?.length) throw new Error(ext?.error ?? 'Nenhum lead retornou do Hub');

      const cpfs = ext.leads.map(l => l.cpf.replace(/\D/g, ''));
      const fila = await hubHig.criarFila(cpfs);
      if (!fila || !fila.ok) throw new Error(fila?.erro ?? 'Falha ao criar fila no n8n');

      setLote(fila.lote);
      try { localStorage.setItem(CHAVE_LOTE, fila.lote); } catch { /* ignora */ }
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
  const aguard  = status?.aguardando ?? 0;
  const fila    = status?.na_fila ?? 0;
  const consult = proc + aguard;
  const pct     = total ? Math.round((consult / total) * 100) : 0;
  const pctFim  = total ? Math.round((proc / total) * 100) : 0;

  const comMargem  = status?.resultados.filter(r => r.status === 'com_margem') ?? [];
  const comContato = comMargem.filter(r => r.telefone_agil);
  // separação rígida: só entra em "sem contato" quem a Ágil JÁ respondeu que não tem telefone.
  // Quem ainda está consultando a Ágil não entra em nenhuma das duas listas.
  const semContato = comMargem.filter(r => !r.telefone_agil && r.agil_consultado);
  const consultandoAgil = comMargem.filter(r => !r.telefone_agil && !r.agil_consultado);
  const semTel = semContato.length;
  const nClt  = comMargem.filter(r => r.melhor_clt).length;
  const nFgts = comMargem.filter(r => r.melhor_fgts).length;

  return (
    <div>
      <Titulo
        titulo="Higienização Hub"
        sub={`Extrai ${LOTE_HUB} leads do Hub Crédito e passa cada CPF no Motor de Crédito (CLT e FGTS em Ágil, V8, Unno e HUB)`}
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

      {erro && (
        <div className="mb-4 rounded-lg border border-red-300/40 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {erro}
        </div>
      )}

      {fase === 'carregando' ? (
        <div className="cartao flex items-center justify-center gap-2 py-12 text-sm text-apagado">
          <Loader2 size={16} className="animate-spin" /> Carregando a última higienização…
        </div>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Kpi rotulo="Já passaram no Motor" valor={consult} detalhe={total ? `de ${total} · ${proc} finalizados` : '—'} />
            <Kpi rotulo="Com margem" valor={com} detalhe={com ? `${nClt} CLT · ${nFgts} FGTS` : '—'} destaque />
            <Kpi rotulo="Aguardando bancos" valor={aguard} detalhe="FGTS/CLT ainda respondendo" />
            <Kpi rotulo="Na fila" valor={fila} detalhe={
              fase === 'higienizando' ? 'ainda não consultados' :
              fase === 'pausado'      ? 'pausado' :
              fase === 'concluido'    ? 'concluído' :
              fase === 'encerrado'    ? 'encerrado' : '—'
            } />
            <Kpi rotulo="Sem telefone na Ágil" valor={semTel} detalhe={consultandoAgil.length ? `+${consultandoAgil.length} consultando a Ágil` : 'vai para Leads saldo sem telefone'} />
          </div>

          {ativo || fase === 'concluido' || fase === 'encerrado' ? (
            <div className="mb-5">
              <div className="mb-1 flex items-center justify-between text-xs text-apagado">
                <span>
                  {rodando && <span className="inline-flex items-center gap-1"><Loader2 size={11} className="animate-spin" /> Higienizando no Motor…</span>}
                  {fase === 'pausado'   && 'Pausado'}
                  {fase === 'concluido' && <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400"><CheckCircle size={11} /> Concluído</span>}
                  {fase === 'encerrado' && 'Encerrado'}
                </span>
                <span>{consult}/{total} no Motor · {proc} finalizados · {pct}%</span>
              </div>
              <div className="relative h-2 overflow-hidden rounded-full bg-fundo">
                <div className="absolute inset-y-0 left-0 rounded-full bg-marca/30 transition-all duration-500" style={{ width: `${pct}%` }} />
                <div className="absolute inset-y-0 left-0 rounded-full bg-marca transition-all duration-500" style={{ width: `${pctFim}%` }} />
              </div>
            </div>
          ) : null}

          {consultandoAgil.length > 0 && (
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-borda bg-cartao px-4 py-2 text-sm text-apagado">
              <Loader2 size={14} className="animate-spin" />
              {consultandoAgil.length} aprovado{consultandoAgil.length > 1 ? 's' : ''} aguardando a Ágil responder o telefone. Só entra{consultandoAgil.length > 1 ? 'm' : ''} em uma das listas depois da resposta.
            </div>
          )}

          {comContato.length > 0 && (
            <div className="cartao mb-5 overflow-hidden">
              <div className="border-b border-borda px-4 py-3 font-medium">Com margem e telefone da Ágil ({comContato.length}).{' '}<a href="/leads-leilao" className="text-sm font-normal text-marca hover:underline">Ficam salvos em Leads leilão com saldo</a></div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-borda bg-fundo text-xs font-medium text-apagado">
                      <th className="px-4 py-2 text-left">CPF</th>
                      <th className="px-4 py-2 text-left">Nome</th>
                      <th className="px-4 py-2 text-left">Aprovado em</th>
                      <th className="px-4 py-2 text-left">Melhor CLT</th>
                      <th className="px-4 py-2 text-left">Melhor FGTS</th>
                      <th className="px-4 py-2 text-left">Telefone</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comContato.map(r => (
                      <tr key={r.cpf} className="border-b border-borda/50 last:border-0 hover:bg-fundo/50">
                        <td className="px-4 py-2 whitespace-nowrap font-mono text-xs text-apagado">{fmtCpf(r.cpf)}</td>
                        <td className="px-4 py-2"><Cadastro d={r} /></td>
                        <td className="px-4 py-2"><Produto r={r} /></td>
                        <td className="px-4 py-2"><Oferta o={r.melhor_clt} /></td>
                        <td className="px-4 py-2"><Oferta o={r.melhor_fgts} /></td>
                        <td className="whitespace-nowrap px-4 py-2 text-green-600 dark:text-green-400">{fmtTel(r.telefone_agil!)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {semContato.length > 0 && (
            <div className="cartao overflow-hidden">
              <div className="border-b border-borda px-4 py-3 font-medium text-apagado">
                Leads sem contato ({semContato.length}): com margem, mas a Ágil não tem telefone.{' '}
                <a href="/leads-sem-telefone" className="text-marca hover:underline">Ficam salvos em Leads saldo sem telefone</a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-borda bg-fundo text-xs font-medium text-apagado">
                      <th className="px-4 py-2 text-left">CPF</th>
                      <th className="px-4 py-2 text-left">Nome</th>
                      <th className="px-4 py-2 text-left">Aprovado em</th>
                      <th className="px-4 py-2 text-left">Melhor CLT</th>
                      <th className="px-4 py-2 text-left">Melhor FGTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {semContato.map(r => (
                      <tr key={r.cpf} className="border-b border-borda/50 last:border-0 hover:bg-fundo/50">
                        <td className="px-4 py-2 whitespace-nowrap font-mono text-xs text-apagado">{fmtCpf(r.cpf)}</td>
                        <td className="px-4 py-2"><Cadastro d={r} /></td>
                        <td className="px-4 py-2"><Produto r={r} /></td>
                        <td className="px-4 py-2"><Oferta o={r.melhor_clt} /></td>
                        <td className="px-4 py-2"><Oferta o={r.melhor_fgts} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {fase === 'idle' && !status && (
            <div className="cartao py-12 text-center text-apagado">
              <Zap size={32} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">Clique em <strong>Iniciar higienização</strong> para extrair {LOTE_HUB} leads do Hub e passar no Motor.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
