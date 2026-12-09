"""Indexador local de caminhos Git, sem dependências externas."""
import argparse
import json
import subprocess
from pathlib import Path

def git(*args):
    return subprocess.check_output(["git", *args]).decode("utf-8", errors="replace").strip()

def build():
    paths = git("ls-files", "-z").split("\0")
    return {"commit": git("rev-parse", "HEAD"), "paths": sorted(p for p in paths if p and not any(x in p.lower() for x in (".env", "secret", "credential", ".pem", ".key")))}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["build", "search"])
    parser.add_argument("query", nargs="*")
    args = parser.parse_args()
    root = Path(git("rev-parse", "--show-toplevel"))
    # Rebuild path metadata on demand to avoid stale branch indexes.
    data = build()
    if args.action == "build":
        print(json.dumps({"commit": data["commit"], "count": len(data["paths"])}, ensure_ascii=False))
    else:
        terms = [q.casefold() for q in args.query]
        if not terms:
            parser.error("Informe um termo")
        for p in [p for p in data["paths"] if all(t in p.casefold() for t in terms)][:30]:
            print(p)

if __name__ == "__main__":
    main()
