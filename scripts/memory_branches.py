"""Read-only multibranch search using Git objects, no checkout changes."""
import argparse
import json
import subprocess
from memory import allowed, symbols

def git(*args):
    return subprocess.check_output(["git", *args], stderr=subprocess.DEVNULL)
def refs():
    rows=git("for-each-ref","--format=%(refname)","refs/heads","refs/remotes").decode().splitlines()
    return [r for r in rows if not r.endswith("/HEAD") and not r.endswith("/memory/v1")]
def search(query, limit=20, branch=None):
    terms=query.casefold().split()
    if not terms: return []
    hits=[]
    seen=set()
    for ref in refs():
        if branch and branch not in ref: continue
        commit=git("rev-parse",ref).decode().strip()
        for row in git("ls-tree","-r","-z",commit).split(b"\0"):
            if not row: continue
            meta,path=row.split(b"\t",1)
            mode,kind,oid=meta.decode().split()
            path=path.decode(errors="replace")
            if kind!="blob" or mode=="120000" or not allowed(path): continue
            key=(ref,path)
            if key in seen: continue
            seen.add(key)
            if all(t in path.casefold() for t in terms):
                hits.append({"ref":ref,"commit":commit,"path":path,"line":0,"symbol":""})
            if int(git("cat-file","-s",oid))>2000000: continue
            for line,name in symbols(git("cat-file","blob",oid).decode(errors="replace")):
                if all(t in (path+" "+name).casefold() for t in terms):
                    hits.append({"ref":ref,"commit":commit,"path":path,"line":line,"symbol":name})
    return sorted(hits,key=lambda x:(not bool(x["symbol"]),x["ref"],x["path"],x["line"]))[:max(1,min(limit,100))]
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("query")
    p.add_argument("--branch")
    p.add_argument("--limit",type=int,default=20)
    a=p.parse_args()
    print(json.dumps(search(a.query,a.limit,a.branch),ensure_ascii=False))
