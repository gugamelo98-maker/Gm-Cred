import { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, RefreshCw } from 'lucide-react';
import { Etiqueta, Kpi, Titulo, Vazio } from '@/componentes/ui';
import { brl, fmtCpf, fmtTel } from '@/util/formato';
import { hubHig, type LeadLeilao, type OfertaHig } from '@/api/higienizacaoHub';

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

const dataBr = (s: string) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

function exportarCsv(leads: LeadLeilao[]) {
  const cel = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const of = (o: OfertaHig | null) => o ? [o.banco, o.valor, o.parcela, o.prazo, o.comissao] : ['', '', '', '', ''];
  const cab = ['CPF', 'Nome', 'Aprovado em', 'CLT banco', 'CLT valor', 'CLT parcela', 'CLT prazo', 'CLT comissão',
    'FGTS banco', 'FGTS valor', 'FGTS parcela', 'FGTS prazo', 'FGTS comissão', 'Outro telefone', 'Lote', 'Data'];
  const linhas = leads.map(l => [l.cpf, l.nome, l.produto, ...of(l.melhor_clt), ...of(l.melhor_fgts), l.telefone_motor, l.lote_id, dataBr(l.data)]);
  const csv = '﻿' + [cab, ...linhas].map(r => r.map(cel).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `leads-saldo-leilao-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function LeadsLeilao() {
  const [leads, setLeads] = useState<LeadLeilao[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    for (let i = 0; i < 4; i++) {
      try {
        const r = await hubHig.leilao();
        setLeads(r?.leads ?? []);
        setCarregando(false);
        return;
      } catch {
        await new Promise(res => setTimeout(res, 3000));
      }
    }
    setErro('Não foi possível carregar agora. O n8n está ocupado; tente de novo em instantes.');
    setCarregando(false);
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const lista = leads ?? [];
  const nClt = lista.filter(l => l.melhor_clt).length;
  const nFgts = lista.filter(l => l.melhor_fgts).length;
  const nOutro = lista.filter(l => l.telefone_motor).length;

  return (
    <div>
      <Titulo
        titulo="Leads com saldo leilão"
        sub="Leads que aprovaram no Motor (CLT ou FGTS) mas não têm telefone na Ágil. Ficam salvos aqui, de todos os lotes da Higienização Hub."
        acoes={<>
          <button className="bt flex items-center gap-2" onClick={() => void carregar()} disabled={carregando}>
            {carregando ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Atualizar
          </button>
          <button className="bt bt-pri flex items-center gap-2" onClick={() => exportarCsv(lista)} disabled={!lista.length}>
            <Download size={16} /> Exportar CSV
          </button>
        </>}
      />

      {erro && <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{erro}</div>}

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi rotulo="Leads salvos" valor={lista.length} destaque />
        <Kpi rotulo="Com CLT" valor={nClt} />
        <Kpi rotulo="Com FGTS" valor={nFgts} />
        <Kpi rotulo="Com telefone de outra fonte" valor={nOutro} />
      </div>

      {leads === null ? (
        <div className="flex h-40 items-center justify-center text-sm text-apagado"><Loader2 size={18} className="mr-2 animate-spin" /> Carregando…</div>
      ) : !lista.length ? (
        <Vazio>Nenhum lead com saldo sem telefone da Ágil por enquanto. Eles aparecem aqui quando a higienização termina de processar cada CPF.</Vazio>
      ) : (
        <div className="cartao overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-borda bg-fundo text-xs font-medium text-apagado">
                  <th className="px-4 py-2 text-left">CPF</th>
                  <th className="px-4 py-2 text-left">Nome</th>
                  <th className="px-4 py-2 text-left">Aprovado em</th>
                  <th className="px-4 py-2 text-left">Melhor CLT</th>
                  <th className="px-4 py-2 text-left">Melhor FGTS</th>
                  <th className="px-4 py-2 text-left">Outro telefone (não Ágil)</th>
                  <th className="px-4 py-2 text-left">Data</th>
                </tr>
              </thead>
              <tbody>
                {lista.map(l => (
                  <tr key={l.cpf} className="border-b border-borda/50 last:border-0 hover:bg-fundo/50">
                    <td className="px-4 py-2 font-mono text-xs text-apagado">{fmtCpf(l.cpf)}</td>
                    <td className="px-4 py-2">{l.nome ?? '—'}</td>
                    <td className="px-4 py-2">
                      <span className="flex gap-1">
                        {l.melhor_clt && <Etiqueta cor="azul">CLT</Etiqueta>}
                        {l.melhor_fgts && <Etiqueta cor="roxo">FGTS</Etiqueta>}
                      </span>
                    </td>
                    <td className="px-4 py-2"><Oferta o={l.melhor_clt} /></td>
                    <td className="px-4 py-2"><Oferta o={l.melhor_fgts} /></td>
                    <td className="px-4 py-2 font-mono text-xs">{l.telefone_motor ? fmtTel(l.telefone_motor) : <span className="text-apagado">—</span>}</td>
                    <td className="px-4 py-2 text-xs text-apagado">{dataBr(l.data)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
