export interface DadosCadastro {
  nome: string | null;
  nome_mae?: string | null;
  nascimento?: string | null;
  empresa?: string | null;
  admissao?: string | null;
}

const dataBr = (s?: string | null) => {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
};

/** tempo desde a admissão, ex.: "2 anos e 3 meses" */
export function tempoEmpresa(admissao?: string | null): string | null {
  const m = String(admissao || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const ini = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const hoje = new Date();
  let meses = (hoje.getFullYear() - ini.getFullYear()) * 12 + (hoje.getMonth() - ini.getMonth());
  if (hoje.getDate() < ini.getDate()) meses--;
  if (meses < 0) return null;
  const a = Math.floor(meses / 12), r = meses % 12;
  const pa = a ? `${a} ano${a > 1 ? 's' : ''}` : '';
  const pm = r ? `${r} ${r > 1 ? 'meses' : 'mês'}` : '';
  return [pa, pm].filter(Boolean).join(' e ') || 'menos de 1 mês';
}

/** célula com o cadastro do cliente: nome completo, nascimento, mãe, empresa e tempo de empresa */
export function Cadastro({ d }: { d: DadosCadastro }) {
  const nasc = dataBr(d.nascimento);
  const tempo = tempoEmpresa(d.admissao);
  return (
    <div className="min-w-[220px] leading-tight">
      <div className="font-medium">{d.nome ?? '—'}</div>
      <div className="mt-0.5 text-xs text-apagado">
        {nasc ? `Nasc. ${nasc}` : 'Nasc. —'}{' · '}{d.nome_mae ? `Mãe: ${d.nome_mae}` : 'Mãe: —'}
      </div>
      <div className="text-xs text-apagado">
        {d.empresa ?? 'Empresa —'}{tempo ? ` · ${tempo} de empresa (desde ${dataBr(d.admissao)})` : ''}
      </div>
    </div>
  );
}
