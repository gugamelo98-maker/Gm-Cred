import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, Link2, Loader2, PlugZap } from 'lucide-react';
import clsx from 'clsx';
import { dadosPost } from '@/api/aoVivo';
import { Modal } from '@/componentes/ui';
import { dataHora } from '@/util/formato';

type Status = { conectado: boolean; expiraEm: string | null; atualizadoEm: string | null };

const PORTAL = 'https://correspondente.agil.com.br';

/** Favorito que roda no portal do Ágil já logado: acha o token (JWT de 3h) e manda para o CRM. */
const favorito = (crm: string) =>
  `javascript:(()=>{let b=null,e=0;const t=s=>{if(typeof s!=='string')return;(s.match(/eyJ[\\w-]+\\.eyJ[\\w-]+\\.[\\w-]+/g)||[]).forEach(j=>{try{const p=JSON.parse(atob(j.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(p.exp>e){e=p.exp;b=j}}catch(x){}})};[localStorage,sessionStorage].forEach(s=>{for(let i=0;i<s.length;i++)t(s.getItem(s.key(i)))});t(document.cookie);if(!b||e*1000<Date.now()){alert('Não achei o token do Ágil. Entre no portal primeiro e clique de novo.');return}window.open('${crm}/motor#agil='+b,'_blank')})()`;

/** Botão "Conectar Ágil" (só admin): guarda o token do portal por 3h em credito.motor_tokens. */
export default function ConectarAgil() {
  const [st, setSt] = useState<Status | null>(null);
  const [aberto, setAberto] = useState(false);
  const [colado, setColado] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [copiou, setCopiou] = useState(false);
  const linkFav = useRef<HTMLAnchorElement>(null);
  const codigo = favorito(window.location.origin);

  const ler = () => dadosPost<Status>('agil_status').then(setSt).catch(() => {});

  async function salvar(token: string) {
    setSalvando(true); setMsg(null);
    try {
      const r = await dadosPost<Status>('agil_token', { token });
      setSt(r); setColado('');
      setMsg({ ok: true, t: `Ágil conectado até ${r.expiraEm ? dataHora(r.expiraEm) : '—'}.` });
    } catch (e) { setMsg({ ok: false, t: (e as Error).message }); }
    finally { setSalvando(false); }
  }

  useEffect(() => {
    // chegou pelo favorito: /motor#agil=<token> (no # o token não vai para o servidor nem para o histórico de rede)
    const m = window.location.hash.match(/agil=([\w.-]+)/);
    if (m) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
      setAberto(true);
      salvar(m[1]);
    } else ler();
    const i = setInterval(ler, 60_000);
    return () => clearInterval(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // o React não deixa href "javascript:" direto; põe pelo DOM
  useEffect(() => { linkFav.current?.setAttribute('href', codigo); }, [aberto, codigo]);

  const ok = !!st?.conectado;
  return (
    <>
      <button className={clsx('bt', !ok && 'border-amber-400 text-amber-700 dark:text-amber-400')} onClick={() => { setMsg(null); setAberto(true); }}
        title={ok && st?.expiraEm ? `Token do Ágil vale até ${dataHora(st.expiraEm)}` : 'Ágil desconectado: clique para conectar'}>
        <PlugZap size={16} className={ok ? 'text-green-600' : ''} />
        {st == null ? 'Ágil' : ok ? `Ágil até ${new Date(st.expiraEm!).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Conectar Ágil'}
      </button>

      <Modal aberto={aberto} fechar={() => setAberto(false)} titulo="Conectar Banco Ágil" largura="max-w-xl">
        <div className="space-y-4 text-sm">
          <div className={clsx('rounded-lg border p-3', ok ? 'border-green-300 bg-green-50 dark:border-green-900 dark:bg-green-950/30' : 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30')}>
            {ok ? <>Conectado. O token vale até <b>{dataHora(st!.expiraEm!)}</b>.</> : <>Desconectado. O portal do Ágil pede captcha no login, então o token (vale 3h) vem do seu navegador.</>}
          </div>

          <ol className="list-decimal space-y-3 pl-5">
            <li>
              <b>Uma vez só:</b> arraste este botão para a barra de favoritos do navegador
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <a ref={linkFav} className="bt bt-pri cursor-grab" onClick={e => e.preventDefault()} draggable title="Arraste para a barra de favoritos"><Link2 size={14} /> GM Cred · Ágil</a>
                <button className="bt bt-sm" onClick={() => navigator.clipboard?.writeText(codigo).then(() => { setCopiou(true); setTimeout(() => setCopiou(false), 1500); })}>
                  {copiou ? <CheckCircle2 size={14} className="text-green-600" /> : <Copy size={14} />} Copiar código
                </button>
              </div>
              <div className="mt-1 text-xs text-apagado">Se não der para arrastar: crie um favorito qualquer e cole o código no lugar do endereço.</div>
            </li>
            <li>
              Entre no portal do Ágil normalmente
              <div className="mt-2"><a className="bt bt-sm" href={PORTAL} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Abrir portal Ágil</a></div>
            </li>
            <li>Já logado no portal, clique no favorito <b>GM Cred · Ágil</b>. O CRM abre e conecta sozinho.</li>
          </ol>

          <details className="rounded-lg border border-borda p-3">
            <summary className="cursor-pointer font-medium">Ou cole o token na mão</summary>
            <div className="mt-2 space-y-2">
              <div className="text-xs text-apagado">No portal: F12 → Rede (Network) → clique em qualquer chamada /api/web-manager → Cabeçalhos → copie o valor de <i>Authorization</i>.</div>
              <textarea className="campo h-20 w-full font-mono text-xs" placeholder="Bearer eyJ..." value={colado} onChange={e => setColado(e.target.value)} />
              <button className="bt bt-pri" disabled={salvando || !colado.trim()} onClick={() => salvar(colado)}>
                {salvando && <Loader2 size={14} className="animate-spin" />} Salvar token
              </button>
            </div>
          </details>

          {salvando && !colado && <div className="flex items-center gap-2 text-apagado"><Loader2 size={14} className="animate-spin" /> Conectando…</div>}
          {msg && <div className={msg.ok ? 'text-green-700 dark:text-green-400' : 'text-red-600'}>{msg.t}</div>}
        </div>
      </Modal>
    </>
  );
}
