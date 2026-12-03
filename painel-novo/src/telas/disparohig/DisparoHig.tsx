import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, RefreshCw, Save, X } from 'lucide-react';
import { Etiqueta, Kpi, Titulo, Vazio } from '@/componentes/ui';
import { brl, fmtCpf, fmtTel } from '@/util/formato';
import { disparoHig, type BotaoHig, type EstadoDisparoHig } from '@/api/disparoHig';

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
  const [imagem, setImagem] = useState('');
  const [rodape, setRodape] = useState('');
  const [botoes, setBotoes] = useState<BotaoHig[]>([]);
  const [aviso, setAviso] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);

  const aplicar = useCallback((r: EstadoDisparoHig, form: boolean) => {
    setE(r); setErro('');
    if (form) {
      setTexto(r.campanha.texto || ''); setNumeros(r.campanha.numeros || []);
      setHIni(r.campanha.hora_inicio); setHFim(r.campanha.hora_fim); setIntervalo(r.campanha.intervalo_min); setSujo(false);
      const x = r.campanha.extra || {};
      setImagem(x.imagem || ''); setRodape(x.rodape || '');
      setBotoes((x.botoes || []).map(b => ({ tipo: b.tipo === 'link' ? 'link' : 'resposta', texto: b.texto || '', url: b.url || '' })));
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

  const validar = () => {
    if (texto.trim().length < 15) return 'Escreva a mensagem (pelo menos 15 letras).';
    for (const b of botoes) {
      if (!b.texto.trim()) return 'Tem botão sem texto.';
      if (b.tipo === 'link' && !/^https?:\/\/\S+$/.test((b.url || '').trim())) return `O link do botão “${b.texto}” precisa começar com https://`;
    }
    if (imagem && !botoes.length) return 'A imagem só vai junto com pelo menos 1 botão.';
    return '';
  };
  const salvar = () => {
    const v = validar(); if (v) { setAviso('⚠️ ' + v); return; }
    setAviso('');
    const extra = { imagem: imagem || '', rodape: rodape.trim(), botoes: botoes.map(b => ({ tipo: b.tipo, texto: b.texto.trim(), url: (b.url || '').trim() })) };
    return acao(() => disparoHig.salvar({ texto, numeros, hora_inicio: hIni, hora_fim: hFim, intervalo_min: intervalo, extra }), true);
  };
  const enviarImagem = (f: File) => {
    const img = new Image(), u = URL.createObjectURL(f);
    setAviso('Enviando imagem…');
    img.onload = async () => {
      URL.revokeObjectURL(u);
      const k = Math.min(1, 1080 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      try { setImagem(await disparoHig.imagem(c.toDataURL('image/jpeg', 0.85).split(',')[1])); setSujo(true); setAviso(''); }
      catch (x) { setAviso('⚠️ ' + (x as Error).message); }
    };
    img.src = u;
  };
  const mudaBotao = (i: number, b: Partial<BotaoHig>) => { setBotoes(botoes.map((x, j) => j === i ? { ...x, ...b } : x)); setSujo(true); };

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

          <h3 className="mb-1 mt-4 text-sm font-medium">Imagem <span className="text-xs font-normal text-apagado">(vai junto com os botões)</span></h3>
          <div className="mb-3 flex items-center gap-2">
            {imagem && <><img src={imagem} alt="" className="h-16 rounded" /><button className="bt bt-sm" onClick={() => { setImagem(''); setSujo(true); }}>Remover</button></>}
            <label className="bt bt-sm cursor-pointer">{imagem ? 'Trocar' : '+ Escolher imagem'}<input type="file" accept="image/*" hidden onChange={ev => ev.target.files?.[0] && enviarImagem(ev.target.files[0])} /></label>
          </div>

          <h3 className="mb-1 text-sm font-medium">Botões <span className="text-xs font-normal text-apagado">(até 3)</span></h3>
          {botoes.map((b, i) => (
            <div key={i} className="mb-2 flex flex-wrap items-center gap-2">
              <select className="campo w-auto" value={b.tipo} onChange={ev => mudaBotao(i, { tipo: ev.target.value as BotaoHig['tipo'] })}>
                <option value="link">Abrir link</option><option value="resposta">Resposta rápida</option>
              </select>
              <input className="campo w-40" maxLength={20} placeholder={b.tipo === 'link' ? 'SIMULAR' : 'BLOQUEAR'} value={b.texto} onChange={ev => mudaBotao(i, { texto: ev.target.value })} />
              {b.tipo === 'link' && <input className="campo min-w-[180px] flex-1" placeholder="https://wa.me/55..." value={b.url || ''} onChange={ev => mudaBotao(i, { url: ev.target.value })} />}
              <button className="bt bt-sm" aria-label="Tirar botão" onClick={() => { setBotoes(botoes.filter((_, j) => j !== i)); setSujo(true); }}><X size={14} /></button>
            </div>
          ))}
          {botoes.length < 3 && <button className="bt bt-sm mb-2" onClick={() => { setBotoes([...botoes, { tipo: 'link', texto: '', url: '' }]); setSujo(true); }}>+ Adicionar botão</button>}
          {botoes.length > 0 && <input className="campo mb-2" maxLength={60} placeholder="Rodapé (opcional)" value={rodape} onChange={ev => { setRodape(ev.target.value); setSujo(true); }} />}

          <h3 className="mb-1 mt-3 text-xs font-medium text-apagado">Prévia</h3>
          <div className="max-w-sm rounded-lg bg-[#e7ffdb] px-3 py-2 text-sm text-gray-900 shadow-sm">
            {botoes.length > 0 && imagem && <img src={imagem} alt="" className="mb-1 rounded" />}
            <div className="whitespace-pre-wrap">{previa(texto) || '—'}</div>
            {botoes.length > 0 && rodape.trim() && <div className="mt-1 text-xs text-gray-500">{rodape}</div>}
            {botoes.filter(b => b.texto.trim()).map((b, i) => <div key={i} className="mt-1 border-t border-gray-200 pt-1 text-center text-[#00a884]">{b.texto}</div>)}
          </div>
          {aviso && <p className="mt-2 text-xs text-amber-600">{aviso}</p>}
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
