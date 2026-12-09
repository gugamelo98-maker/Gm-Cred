# GM CRED Memory
1. Identifique branch e git status. Leia CURRENT_STATE.md; consulte BRANCHES.md e PROJECT_MAP.md somente se necessário.
2. Use MCP search_code ou python scripts/memory.py search <termo> para localizar símbolos. Consulte apenas os trechos necessários; confirme no código.
3. Para SQL consulte DATABASE.md; para n8n WORKFLOWS.md. Mapas são preliminares, não prova de implantação.
4. Ao concluir execute python scripts/memory.py build e registre resumo em CURRENT_STATE.md: branch, alterações, testes e próximo passo. Não publique dados sensíveis; mantenha detalhes internos localmente.
5. Não carregue todos os documentos por padrão. Não confunda memória com código fonte.

6. Para localizar código em outras branches, use MCP search_branches ou python scripts/memory_branches.py <termo> --branch <filtro>. Busca somente refs disponíveis localmente; não troca branch. A busca multibranch ainda percorre blobs a cada consulta; prefira o índice local quando souber a branch.
