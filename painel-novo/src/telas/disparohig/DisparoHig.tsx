import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, RefreshCw, Save } from 'lucide-react';
import { Etiqueta, Kpi, Titulo, Vazio } from '@/componentes/ui';
import { brl, fmtCpf, fmtTel } from '@/util/formato';
import { disparoHig, type EstadoDisparoHig } from '@/api/disparoHig';

const VARS = [
  { v: '{nome}', d: 'primeiro nome do cliente' },
  { v: '{valor}', d: 'valor liberado no Motor' },
  { v: '{saudacao}', d: 'Bom dia / Boa tarde / Boa noite' },
];

const previa = (t: string) => {
  const h = new Date().getHours();
  return t.replace(/\{saudacao\}/gi, h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite')
    .replace(/\{nome\}/g, 'Maria').replace(/\{valor\}/g, brl(3341.76));
};

const dataBr = (s: string | null) => s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

/** Disparo automático: lead da higienização com saldo + telefone da Ágil recebe a mensagem, o dia todo. */
export default function DisparoHig() {
  const [e, setE] = useState<EstadoDisparoHig | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [texto, setTexto] = useState('');
  const [numeros, setNumeros] = useState<string[]>([]);
  const [hIni, setHIni] = useState(8);
  const [hFim, setHFim] = useState(20);
  const [intervalo, setIntervalo] = useState(2);
  const [sujo, setSujo] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  const aplicar = useCallback((r: EstadoDisparoHig, form: boolean) => {
    setE(r); setErro('');
    if (form) {
      setTexto(r.campanha.texto || ''); setNumeros(r.campanha.numeros || []);
      setHIni(r.campanha.hora_inicio); setHFim(r.campanha.hora_fim); setIntervalo(r.campanha.intervalo_min); setSujo(false);
    }
  }, []);

  const carregar = useCallback(async (form = false) => {
    try { aplicar(await disparoHig.estado(), form); } catch (x) { setErro((x as Error).message); }
  }, [aplicar]);

  useEffect(() => { void carregar(true); }, [carregar]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) void carregar(false); }, 60000);
    return () => clearInterval(t);
  }, [carregar]);

  const acao = async (f: () => Promise<EstadoDisparoHig>, form: boolean) => {
    setOcupado(true);
    try { aplicar(await f(), form); } catch (x) { setErro((x as Error).message); }
    setOcupado(false);
  };

  const salvar = () => acao(() => disparoHig.salvar({ texto, numeros, hora_inicio: hIni, hora_fim: hFim, intervalo_min: intervalo }), true);

  const ligar = async () => {
    if (sujo) { alert('Salve as alterações antes de ligar.'); return; }
    if (!numeros.length) { alert('Escolha pelo menos um número para disparar.'); return; }
    if (!confirm(`Ligar o disparo automático?\n\nTodo lead da higienização com saldo e telefone da Ágil vai receber a mensagem, das ${hIni}h às ${hFim}h, 1 por número a cada ${intervalo} min.\n\n${e?.fila.na_fila ?? 0} já estão na fila.`)) return;
    await acao(disparoHig.ligar, false);
  };

  const inserir = (v: string) => {
    const el = area.current;
    const ini = el?.selectionStart ?? texto.length, fim = el?.selectionEnd ?? texto.length;
    setTexto(texto.slice(0, ini) + v + texto.slice(fim)); setSujo(true);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(ini + v.length, ini + v.length); });
  };

  if (!e) {
    return (
      <div>
        <Titulo titulo="Disparo Higienização" />
        {erro ? <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{erro}</div>
          : <div className="flex h-40 items-center justify-center text-sm text-apagado"><Loader2 size={18} className="mr-2 animate-spin" /> Carregando…</div>}
      </div>
    );
  }

  const ativo = e.campanha.status === 'ativo';
  const f = e.fila;
  const chips = e.numeros.filter(n => (n.funcao || 'disparo') === 'disparo');

  return (
    <div>
      <Titulo
        titulo="Disparo Higienização"
        sub="Lead da higienização com saldo e telefone da Ágil recebe a mensagem automaticamente, o dia todo."
        acoes={<>
          <button className="bt flex items-center gap-2" onClick={() => void carregar(false)} disabled={ocupado}><RefreshCw size={16} /> Atualizar</button>
          {ativo
            ? <button className="bt flex items-center gap-2" onClick={() => void acao(disparoHig.pausar, false)} disabled={ocupado}><Pause size={16} /> Pausar</button>
            : <button className="bt bt-pri flex items-center gap-2" onClick={() => void ligar()} disabled={ocupado}><Play size={16} /> Ligar disparo</button>}
        </>}
      />

      {erro && <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{erro}</div>}

      <div className="mb-4 flex items-center gap-2 text-sm">
        {ativo ? <Etiqueta cor="verde">Ligado</Etiqueta> : <Etiqueta cor="amarelo">Pausado</Etiqueta>}
        <span className="text-apagado">{ativo ? `Enviando das ${e.campanha.hora_inicio}h às ${e.campanha.hora_fim}h · ${e.campanha.numeros.length} número(s)` : 'Nada é enviado enquanto estiver pausado. Os leads continuam entrando na fila.'}</span>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi rotulo="Na fila" valor={f.na_fila} destaque />
        <Kpi rotulo="Enviadas hoje" valor={f.enviadas_hoje} />
        <Kpi rotulo="Enviadas (total)" valor={f.enviadas} />
        <Kpi rotulo="Responderam" valor={f.responderam} />
        <Kpi rotulo="Removidos" valor={f.removidos} detalhe="bloqueado ou já em atendimento" />
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="cartao p-4">
          <h2 className="mb-2 font-semibold">Mensagem</h2>
          <div className="mb-2 flex flex-wrap gap-2">
            {VARS.map(x => <button key={x.v} className="bt bt-sm" title={x.d} onClick={() => inserir(x.v)}>{x.v}</button>)}
          </div>
          <textarea ref={area} className="campo min-h-48 font-mono text-sm" value={texto} onChange={ev => { setTexto(ev.target.value); setSujo(true); }} />
          <p className="mt-1 text-xs text-apagado">{'{nome}'} = primeiro nome · {'{valor}'} = valor liberado no Motor · {'{saudacao}'} = bom dia/boa tarde/boa noite</p>
          <h3 className="mb-1 mt-4 text-xs font-medium text-apagado">Prévia</h3>
          <div className="whitespace-pre-wrap rounded-lg bg-fundo px-3 py-2 text-sm">{previa(texto) || '—'}</div>
        </section>

        <section className="cartao p-4">
          <h2 className="mb-2 font-semibold">Números que disparam</h2>
          {!chips.length ? <Vazio>Nenhum número com função “disparo”.</Vazio> : (
            <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {chips.map(n => (
                <label key={n.nome} className="flex cursor-pointer items-center gap-2 rounded-lg border border-borda px-3 py-2 text-sm">
                  <input type="checkbox" checked={numeros.includes(n.nome)}
                    onChange={ev => { setNumeros(ev.target.checked ? [...numeros, n.nome] : numeros.filter(x => x !== n.nome)); setSujo(true); }} />
                  <span className="flex-1">
                    <span className="font-medium">{n.nome}</span>
                    <span className="block text-xs text-apagado">{n.numero ? fmtTel(n.numero) : '—'}{n.perfil ? ` · ${n.perfil}` : ''}</span>
                  </span>
                  {n.estado === 'open' ? <Etiqueta cor="verde">Conectado</Etiqueta> : <Etiqueta cor="vermelho">Desconectado</Etiqueta>}
                </label>
              ))}
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <label className="text-xs text-apagado">Começa às
              <select className="campo mt-1" value={hIni} onChange={ev => { setHIni(Number(ev.target.value)); setSujo(true); }}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h}h</option>)}
              </select>
            </label>
            <label className="text-xs text-apagado">Para às
              <select className="campo mt-1" value={hFim} onChange={ev => { setHFim(Number(ev.target.value)); setSujo(true); }}>
                {Array.from({ length: 24 }, (_, h) => h + 1).map(h => <option key={h} value={h}>{h}h</option>)}
              </select>
            </label>
            <label className="text-xs text-apagado">1 msg por número a cada
              <select className="campo mt-1" value={intervalo} onChange={ev => { setIntervalo(Number(ev.target.value)); setSujo(true); }}>
                {[1, 2, 3, 5, 10, 15].map(m => <option key={m} value={m}>{m} min</option>)}
              </select>
            </label>
          </div>
          <button className="bt bt-pri mt-4 flex items-center gap-2" onClick={() => void salvar()} disabled={ocupado || !sujo}>
            {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salvar
          </button>
          {sujo && <p className="mt-2 text-xs text-amber-600">Alterações não salvas.</p>}
        </section>
      </div>

      <section className="cartao overflow-hidden">
        <h2 className="border-b border-borda px-4 py-3 font-semibold">Contatos <span className="text-sm font-normal text-apagado">({e.contatos.length})</span></h2>
        {!e.contatos.length ? <div className="p-4"><Vazio>Ninguém na fila ainda. Entram aqui os leads da higienização com saldo e telefone da Ágil.</Vazio></div> : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead><tr><th>Nome</th><th>Telefone</th><th>CPF</th><th>Valor liberado</th><th>Situação</th><th>Número</th><th>Enviado em</th></tr></thead>
              <tbody>
                {e.contatos.map((c, i) => (
                  <tr key={i}>
                    <td>{c.nome}</td>
                    <td className="num whitespace-nowrap">{fmtTel(c.telefone)}</td>
                    <td className="num whitespace-nowrap">{c.cpf ? fmtCpf(c.cpf) : '—'}</td>
                    <td className="num whitespace-nowrap">{c.valor ? brl(c.valor) : '—'}</td>
                    <td>{c.status === 'na_fila' ? <Etiqueta cor="cinza">Na fila</Etiqueta>
                      : c.status === 'removido' ? <Etiqueta cor="vermelho">{c.erro || 'Removido'}</Etiqueta>
                      : c.respondeu ? <Etiqueta cor="verde">Respondeu</Etiqueta> : <Etiqueta cor="azul">Enviada</Etiqueta>}</td>
                    <td className="whitespace-nowrap text-xs">{c.instancia || '—'}</td>
                    <td className="num whitespace-nowrap text-xs">{dataBr(c.enviado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
