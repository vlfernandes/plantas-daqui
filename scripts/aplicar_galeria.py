"""Folhas de contato e aplicação das escolhas da galeria (depois de scripts/candidatas_galeria.py).

python scripts/aplicar_galeria.py folhas PASTA slug [slug ...]
    miniaturas numeradas (até 4 plantas por imagem) em PASTA/folha.jpg; precisa de Pillow. Moldura amarela =
    foto que já está na ficha; f = observação com flor, F = com fruto, m = fora do Brasil.
python scripts/aplicar_galeria.py aplicar ESCOLHAS.json
    ESCOLHAS = {"slug": [3, 1, 7]}: os números da folha, na ordem da galeria (o primeiro é a principal).
    Muda só o campo `fotos` da ficha e mantém a formatação do arquivo.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.ficha import MAX_FOTOS, Foto  # noqa: E402

CANDIDATAS = RAIZ / "data/raw/fotos_galeria.json"
FICHAS = RAIZ / "curadoria/fichas"
COLUNAS, LADO, POR_PLANTA = 10, 156, 20


def numeradas(item: dict) -> list[dict]:
    """Fotos na numeração da folha: as atuais (como estavam na consulta) e depois as candidatas."""
    return ([{"foto": f, "atual": True} for f in item["atuais"]] + item["candidatas"])[:POR_PLANTA]


def aplicar(caminho: Path, item: dict, escolha: list[int]) -> bool:
    """Grava as fotos escolhidas em `caminho`; devolve se a principal mudou."""
    if not 1 <= len(escolha) <= MAX_FOTOS or len(set(escolha)) != len(escolha):
        raise ValueError(f"{caminho.stem}: escolha inválida {escolha}")
    fotos = numeradas(item)
    if not all(1 <= n <= len(fotos) for n in escolha):
        raise ValueError(f"{caminho.stem}: número fora da folha {escolha}")
    texto = caminho.read_text(encoding="utf-8")
    ficha = json.loads(texto)
    antes = ficha["fotos"][0]["origem"] if ficha["fotos"] else None
    ficha["fotos"] = [Foto(**fotos[n - 1]["foto"]).model_dump() for n in escolha]
    fim = "\n" if texto.endswith("\n") else ""
    caminho.write_text(json.dumps(ficha, ensure_ascii=False, indent=2) + fim, encoding="utf-8")
    return antes != ficha["fotos"][0]["origem"]


def folha(pasta: Path, itens: dict[str, dict]) -> Path:
    from concurrent.futures import ThreadPoolExecutor

    import httpx
    from PIL import Image, ImageDraw, ImageFont, ImageOps

    cache = pasta / "miniaturas"
    cache.mkdir(parents=True, exist_ok=True)

    def baixar(url: str) -> Path | None:
        arq = cache / url.split("/photos/")[1].replace("/", "-")
        if not arq.exists():
            try:
                r = httpx.get(url.replace("/medium.", "/small."), timeout=30)
                r.raise_for_status()
            except httpx.HTTPError:
                return None
            arq.write_bytes(r.content)
        return arq

    linhas = {s: -(-len(numeradas(i)) // COLUNAS) or 1 for s, i in itens.items()}
    img = Image.new("RGB", (COLUNAS * LADO, sum(22 + n * LADO for n in linhas.values())), "white")
    d = ImageDraw.Draw(img)
    try:
        fonte = ImageFont.truetype("Arial.ttf", 16)
    except OSError:
        fonte = ImageFont.load_default(16)  # sem acentos
    y = 0
    with ThreadPoolExecutor(6) as ex:
        for slug, item in itens.items():
            d.text((4, y + 1), f"{slug} · {item['nome']} · {item['popular']} · {item['tipo']}", fill="black", font=fonte)
            y += 22
            fotos = numeradas(item)
            for i, (c, arq) in enumerate(zip(fotos, ex.map(lambda c: baixar(c["foto"]["url"]), fotos))):
                x, yy = (i % COLUNAS) * LADO, y + i // COLUNAS * LADO
                if arq:
                    mini = ImageOps.contain(Image.open(arq).convert("RGB"), (LADO - 4, LADO - 4))
                    img.paste(mini, (x + (LADO - mini.width) // 2, yy + (LADO - mini.height) // 2))
                marca = str(i + 1) + {"flor": "f", "fruto": "F"}.get(c.get("fase"), "") + (
                    "m" if c.get("brasil") is False else "")
                d.rectangle((x, yy, x + 12 + 9 * len(marca), yy + 20), fill="yellow" if c.get("atual") else "white")
                d.text((x + 4, yy), marca, fill="black", font=fonte)
            y += linhas[slug] * LADO
    saida = pasta / "folha.jpg"
    img.save(saida, quality=85)
    return saida


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="acao", required=True)
    p = sub.add_parser("folhas")
    p.add_argument("pasta", type=Path)
    p.add_argument("slugs", nargs="+")
    p = sub.add_parser("aplicar")
    p.add_argument("escolhas", type=Path)
    args = ap.parse_args()
    dados = json.loads(CANDIDATAS.read_text(encoding="utf-8"))
    if args.acao == "folhas":
        print(folha(args.pasta, {s: dados[s] for s in args.slugs}))
        return 0
    trocadas = []
    escolhas = json.loads(args.escolhas.read_text(encoding="utf-8"))
    for slug, escolha in escolhas.items():
        if aplicar(FICHAS / f"{slug}.json", dados[slug], escolha):
            trocadas.append(slug)
    print(f"{len(escolhas)} fichas gravadas; principal trocada em {len(trocadas)}: {', '.join(trocadas)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
