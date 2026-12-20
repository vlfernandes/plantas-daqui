"""Gera as fixtures da Flora no formato real do DwC-A (rodar uma vez)."""
from pathlib import Path

D = Path(__file__).parent / "flora"
HDR = ("id\ttaxonID\tacceptedNameUsageID\tparentNameUsageID\toriginalNameUsageID\tscientificName\t"
       "acceptedNameUsage\tparentNameUsage\tnamePublishedIn\tnamePublishedInYear\thigherClassification\t"
       "kingdom\tphylum\tclass\torder\tfamily\tgenus\tspecificEpithet\tinfraspecificEpithet\ttaxonRank\t"
       "scientificNameAuthorship\ttaxonomicStatus\tnomenclaturalStatus\tmodified\tbibliographicCitation\treferences")
URL = "http://reflora.jbrj.gov.br/reflora/listaBrasil/FichaPublicaTaxonUC/FichaPublicaTaxonUC.do?id=FB"


def taxon(i, sci, grupo, kingdom, family, genus, epit, rank, author, status, aceito=""):
    hc = f"Flora e Funga;{grupo};stricto sensu;{family}"
    cols = [i, i, aceito, "", "", sci, "", "", "", "", hc, kingdom, "", "", "", family, genus, epit, "",
            rank, author, status, "NOME_CORRETO", "2025-10-10", "Flora do Brasil", URL + str(i)]
    return "\t".join(str(c) for c in cols)


rows = [
    taxon(10560, "Eugenia uniflora L.", "Angiospermas", "Plantae", "Myrtaceae", "Eugenia", "uniflora", "ESPECIE", "L.", "NOME_ACEITO"),
    taxon(36895, "Eugenia brasiliana (L.) Aubl.", "Angiospermas", "Plantae", "Myrtaceae", "Eugenia", "brasiliana", "ESPECIE", "(L.) Aubl.", "SINONIMO", aceito=10560),
    taxon(900, "Exotica sp. A", "Angiospermas", "Plantae", "Fabaceae", "Exotica", "sp", "ESPECIE", "A", "NOME_ACEITO"),
    taxon(901, "Mista baiana B", "Angiospermas", "Plantae", "Cactaceae", "Mista", "baiana", "ESPECIE", "B", "NOME_ACEITO"),
    taxon(902, "Alga nativa C", "Algas", "Plantae", "Algaceae", "Alga", "nativa", "ESPECIE", "C", "NOME_ACEITO"),
    taxon(904, "Pais semestado D", "Angiospermas", "Plantae", "Cactaceae", "Pais", "semestado", "ESPECIE", "D", "NOME_ACEITO"),
    taxon(903, "Eugenia L.", "Angiospermas", "Plantae", "Myrtaceae", "Eugenia", "", "GENERO", "L.", "NOME_ACEITO"),
]
(D / "taxon.txt").write_text(HDR + "\n" + "\n".join(rows) + "\n", encoding="utf-8")

PITANGA_BIOMAS = '{"endemism":"Não endemica","phytogeographicDomain":["Caatinga","Cerrado","Mata Atlântica","Pampa"]}'
dist = [
    "id\tlocationID\tcountryCode\testablishmentMeans\toccurrenceRemarks",
    f"10560\tBR-ES\tBR\tNativa\t{PITANGA_BIOMAS}",
    f"10560\tBR-MS\tBR\tNativa\t{PITANGA_BIOMAS}",
    '36895\tBR-ES\tBR\tNativa\t{"endemism":"Não endemica","phytogeographicDomain":["Mata Atlântica"]}',
    '900\tBR-SP\tBR\tExótica\t{"endemism":"Não endemica","phytogeographicDomain":["Mata Atlântica"]}',
    '901\tBR-BA\tBR\tNativa\t{"endemism":"Endemica","phytogeographicDomain":["Caatinga"]}',
    '901\tBR-SP\tBR\tExótica\t{"endemism":"Não endemica","phytogeographicDomain":["Mata Atlântica"]}',
    '902\tBR-RJ\tBR\tNativa\t{"endemism":"Não endemica","phytogeographicDomain":["Mata Atlântica"]}',
    '904\t\tBR\tNativa\t{"endemism":"Endemica","phytogeographicDomain":["Caatinga"]}',
    '903\tBR-RJ\tBR\tNativa\t{"endemism":"Não endemica","phytogeographicDomain":["Mata Atlântica"]}',
]
(D / "distribution.txt").write_text("\n".join(dist) + "\n", encoding="utf-8")

prof = [
    "id\tlifeForm\thabitat",
    '10560\t{"lifeForm":["Arbusto"],"habitat":["Terrícola"],"vegetationType":["Restinga"]}\t',
    "901\t\t",
]
(D / "speciesprofile.txt").write_text("\n".join(prof) + "\n", encoding="utf-8")

vern = [
    "id\tvernacularName\tlanguage\tlocality",
    "10560\tpitangueira\tPORTUGUES\tsudeste, sul",
    "10560\tpitanga\tPORTUGUES\t",
]
(D / "vernacularname.txt").write_text("\n".join(vern) + "\n", encoding="utf-8")
