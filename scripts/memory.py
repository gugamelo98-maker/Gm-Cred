"""Local incremental source index. Python 3.9+, no dependencies."""
import argparse
import hashlib
import json
import re
import sqlite3
import subprocess
from pathlib import Path

EXT = {".py", ".js", ".jsx", ".ts", ".tsx", ".sql", ".html", ".md"}
PAT = re.compile(r"\b(?:function|class|def|interface|type|CREATE\s+(?:OR\s+REPLACE\s+)?(?:TABLE|FUNCTION|VIEW)|(?:const|let)\s+)\s*([\w.$]+)", re.I)
ROUTE = re.compile(r"\b(?:app|router)\.(?:get|post|put|patch|delete)\s*\(\s*['\"]([^'\"]+)")
def git(*args):
    return subprocess.check_output(["git", *args])
def allowed(p):
    return Path(p).suffix.lower() in EXT and not any(x in p.lower() for x in (".env","secret","credential","node_modules","vendor/","private","token","password"))
def symbols(source):
    for n,line in enumerate(source.splitlines(),1):
        for pat in (PAT, ROUTE):
            for m in pat.finditer(line):
                yield n,m.group(1)
def refresh(db,root):
    paths = set(p for p in git("ls-files","-z").decode(errors="replace").split("\0") if p and allowed(p))
    old = dict(db.execute("select path,digest from files"))
    for p in old.keys()-paths:
        db.execute("delete from files where path=?",(p,))
        db.execute("delete from symbols where path=?",(p,))
    for p in sorted(paths):
        f=root/p
        if f.is_symlink() or not f.is_file() or f.stat().st_size>2000000:
            db.execute("delete from files where path=?",(p,))
            db.execute("delete from symbols where path=?",(p,))
            continue
        raw=f.read_bytes()
        digest=hashlib.sha256(raw).hexdigest()
        if old.get(p)==digest: continue
        db.execute("delete from symbols where path=?",(p,))
        db.execute("insert or replace into files values (?,?)",(p,digest))
        db.executemany("insert into symbols values (?,?,?)",((p,n,s) for n,s in symbols(raw.decode(errors="replace"))))
    db.commit()
def main():
    p=argparse.ArgumentParser()
    p.add_argument("action",choices=["build","search"])
    p.add_argument("query",nargs="*")
    p.add_argument("--limit",type=int,default=20)
    a=p.parse_args()
    root=Path(git("rev-parse","--show-toplevel").decode().strip())
    cache=Path(git("rev-parse","--absolute-git-dir").decode().strip())/"gm-memory.sqlite"
    with sqlite3.connect(cache) as db:
        db.executescript("create table if not exists files(path text primary key,digest text);create table if not exists symbols(path text,line integer,name text);")
        refresh(db,root)
        if a.action=="build":
            print(json.dumps({"files":db.execute("select count(*) from files").fetchone()[0],"symbols":db.execute("select count(*) from symbols").fetchone()[0]}))
        else:
            if not a.query: p.error("Informe termo")
            terms=[x.casefold() for x in a.query]
            rows=list(db.execute("select path,line,name from symbols"))+[(x[0],0,"") for x in db.execute("select path from files")]
            matches=[r for r in rows if all(t in (r[0]+" "+r[2]).casefold() for t in terms)]
            for path,line,name in sorted(matches,key=lambda r:(not bool(r[2]),r[0],r[1]))[:max(1,min(a.limit,100))]:
                print(f"{path}:{line} {name}")
if __name__=="__main__": main()
