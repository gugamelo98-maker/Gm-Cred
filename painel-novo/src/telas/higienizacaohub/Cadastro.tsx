export interface DadosCadastro {
  nome: string | null;
  nome_mae?: string | null;
  nascimento?: string | null;
  empresa?: string | null;
  admissao?: string | null;
}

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

/** célula do cliente na tabela: só o nome (os dados pessoais ficam salvos, mas não aparecem na tela) */
export function Cadastro({ d }: { d: DadosCadastro }) {
  return <span className="font-medium">{d.nome ?? '—'}</span>;
}
