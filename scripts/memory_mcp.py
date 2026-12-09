"""Minimal stdio MCP server, no external dependencies."""
import json
import subprocess
import sys
from pathlib import Path
SCRIPT = Path(__file__).with_name("memory.py")
def dispatch(method, params):
    if method == "initialize":
        return {"protocolVersion":params.get("protocolVersion","2024-11-05"),"capabilities":{"tools":{}},"serverInfo":{"name":"gm-memory","version":"1.0"}}
    if method == "ping": return {}
    if method == "tools/list":
        from memory_branches import refs
        # Tools are read-only.
        return {"tools":[{"name":"search_code","description":"Find local tracked code symbols and paths","inputSchema":{"type":"object","properties":{"query":{"type":"string"}},"required":["query"]}},{"name":"search_branches","description":"Search symbols across available Git refs without checkout","inputSchema":{"type":"object","properties":{"query":{"type":"string"},"branch":{"type":"string"}},"required":["query"]}}]}
    if method == "tools/call" and params.get("name")=="search_branches":
        from memory_branches import search
        args=params["arguments"]
        return {"content":[{"type":"text","text":json.dumps(search(args["query"],branch=args.get("branch")),ensure_ascii=False)}]}
    if method == "tools/call" and params.get("name")=="search_code":
        query=params["arguments"]["query"].strip()
        if not query: raise ValueError("Empty query")
        result=subprocess.run([sys.executable,str(SCRIPT),"search","--",query],capture_output=True,text=True,timeout=30)
        return {"content":[{"type":"text","text":result.stdout if result.returncode==0 else "Index search failed"}],"isError":result.returncode!=0}
    raise ValueError("Unsupported method")
for line in sys.stdin:
    req={}
    try:
        req=json.loads(line)
        if "id" not in req: continue
        response={"jsonrpc":"2.0","id":req["id"],"result":dispatch(req["method"],req.get("params",{}))}
    except Exception:
        response={"jsonrpc":"2.0","id":req.get("id"),"error":{"code":-32603,"message":"Request failed"}}
    print(json.dumps(response),flush=True)
