# Instalação
A branch memory/v1 é isolada. Integre apenas os arquivos de memória e scripts à branch de trabalho, preservando instruções existentes. Não faça merge indiscriminado da main.
Na raiz do checkout: python scripts/test_memory.py; python scripts/memory.py build; python scripts/memory.py search motor.
Claude Code: claude mcp add --transport stdio gm-memory -- python /CAMINHO/DO/REPO/scripts/memory_mcp.py
Codex: codex mcp add gm-memory -- python /CAMINHO/DO/REPO/scripts/memory_mcp.py
Execute o cliente na raiz do checkout desejado. O índice é local ao diretório Git, atualizado automaticamente a cada busca por hash de conteúdo; não envia código a serviços externos. Não indexa arquivos não rastreados. Extração heurística, não AST. Revisar nomes retornados antes de compartilhar. Não publicar regras internas sensíveis em repositório público.
A atualização semântica de CURRENT_STATE.md e DECISIONS.md é responsabilidade do agente ao concluir tarefas. Não confundir atualização de índice com atualização de documentação.
