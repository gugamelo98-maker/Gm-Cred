#!/usr/bin/env python3
"""
Aceite automático de autorização de acesso a dados - Ágil Correspondente
Uso: python autoriza_agil.py <cpf> <nome> <telefone>

Requer variável de ambiente AGIL_TOKEN com o Bearer token.
"""
import sys
import os
import requests

BASE_URL = "https://correspondente.agil.com.br/api/web-manager"
SIGN_URL = "https://assinatura.agil.com.br/api/consigned-worker/credit-solicitation"

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36"


def send_auth_request(token, cpf, name, phone):
    cpf = cpf.replace(".", "").replace("-", "")
    r = requests.post(
        f"{BASE_URL}/consigned-worker/self-hire/credit-solicitation"
        "/send-data-access-authorization-request",
        headers={
            "Authorization": f"Bearer {token}",
            "User-Agent": UA,
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/json",
            "Origin": "https://correspondente.agil.com.br",
            "Referer": "https://correspondente.agil.com.br/consigned-worker/self-hire",
        },
        json={"cpf": cpf, "name": name, "cell_phone": phone},
    )
    r.raise_for_status()
    return r.json()["info"]["signature_link"]


def resolve_hash(shortener_url):
    r = requests.get(shortener_url, allow_redirects=True, headers={"User-Agent": UA})
    return r.url.rstrip("/").split("/")[-1]


def accept(request_hash):
    r = requests.post(
        f"{SIGN_URL}/accepted-or-reject-data-access-authorization-request",
        headers={
            "User-Agent": UA,
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/json",
            "Origin": "https://assinatura.agil.com.br",
            "Referer": f"https://assinatura.agil.com.br/consigned-worker/"
                       f"data-access-authorization-request/{request_hash}",
        },
        json={"hash": request_hash, "status": "ACCEPTED"},
    )
    r.raise_for_status()
    return r.json()


def process(cpf, name, phone):
    token = os.environ.get("AGIL_TOKEN")
    if not token:
        token = input("Cole o Bearer token: ").strip()

    cpf = cpf.replace(".", "").replace("-", "")

    print(f"Enviando autorização → {name} | {cpf} | {phone}")
    sig_link = send_auth_request(token, cpf, name, phone)
    print(f"Link: {sig_link}")

    req_hash = resolve_hash(sig_link)
    result = accept(req_hash)
    print(f"Aceite OK: {result}")


if __name__ == "__main__":
    if len(sys.argv) == 4:
        process(sys.argv[1], sys.argv[2], sys.argv[3])
    else:
        print("Uso: python autoriza_agil.py <cpf> <nome> <telefone>")
        cpf   = input("CPF: ").strip()
        name  = input("Nome: ").strip()
        phone = input("Telefone: ").strip()
        process(cpf, name, phone)
