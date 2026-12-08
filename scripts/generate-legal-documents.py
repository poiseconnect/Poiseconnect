"""Generate review-only Word documents from the existing legal Markdown sources.

Run with python-docx and markdown-it-py installed in a local environment.
Existing output files are never overwritten without --replace.
"""

import argparse
from pathlib import Path
import re

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from markdown_it import MarkdownIt


ROOT = Path(__file__).resolve().parents[1]
LEGAL = ROOT / "docs" / "legal"
OUTPUT = LEGAL / "prueffassungen-word"
CONTRACT = "kooperationsvertrag-dezember-2026-aktualisiert.md"
CONTRACT_C_HEADING = "**Anlage C – Einvernehmliche Vergütungsregelung ab 1. Oktober 2026**"
WARNING = (
    "PRÜFFASSUNG – NICHT ZUM VERSAND ODER ZUR VERÖFFENTLICHUNG FREIGEGEBEN. "
    "Offene Angaben und rechtliche Prüfung sind vor Verwendung abzuschließen."
)


def add_hyperlink(paragraph, label, target):
    relation = paragraph.part.relate_to(
        target,
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True,
    )
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), relation)
    run = OxmlElement("w:r")
    properties = OxmlElement("w:rPr")
    style = OxmlElement("w:rStyle")
    style.set(qn("w:val"), "Hyperlink")
    properties.append(style)
    run.append(properties)
    text = OxmlElement("w:t")
    text.text = label
    run.append(text)
    hyperlink.append(run)
    paragraph._p.append(hyperlink)


def render_inline(paragraph, token):
    bold = False
    italic = False
    link_target = None
    link_text = []
    for child in token.children or []:
        if child.type == "strong_open":
            bold = True
        elif child.type == "strong_close":
            bold = False
        elif child.type == "em_open":
            italic = True
        elif child.type == "em_close":
            italic = False
        elif child.type == "link_open":
            link_target = child.attrGet("href")
            link_text = []
        elif child.type == "link_close":
            label = "".join(link_text)
            if link_target and link_target.startswith(("https://", "http://", "mailto:")):
                add_hyperlink(paragraph, label, link_target)
            else:
                paragraph.add_run(label)
            link_target = None
        elif child.type in {"text", "code_inline", "softbreak", "hardbreak"}:
            content = child.content if child.type in {"text", "code_inline"} else " "
            if link_target is not None:
                link_text.append(content)
            else:
                run = paragraph.add_run(content)
                run.bold = bold
                run.italic = italic


def convert(source):
    document = Document()
    section = document.sections[0]
    section.top_margin = Cm(2.2)
    section.bottom_margin = Cm(2.2)
    section.left_margin = Cm(2.4)
    section.right_margin = Cm(2.2)
    normal = document.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10.5)
    normal.paragraph_format.space_after = Pt(5)
    warning = document.add_paragraph()
    warning.alignment = WD_ALIGN_PARAGRAPH.CENTER
    warning_run = warning.add_run(WARNING)
    warning_run.bold = True
    warning_run.font.color.rgb = RGBColor.from_string("9C241C")
    warning_run.font.size = Pt(9)

    tokens = MarkdownIt("commonmark", {"html": True}).enable("table").parse(source)
    source_lines = source.splitlines()
    list_types = []
    list_item_number = None
    paragraph = None
    table = None
    cells = []
    row_cells = []
    for token in tokens:
        if token.type in {"bullet_list_open", "ordered_list_open"}:
            list_types.append(token.type)
        elif token.type in {"bullet_list_close", "ordered_list_close"}:
            list_types.pop()
        elif token.type == "list_item_open" and list_types[-1] == "ordered_list_open":
            match = re.match(r"\s*(\d+)[.)]\s+", source_lines[token.map[0]])
            list_item_number = match.group(1) if match else None
        elif token.type == "heading_open":
            paragraph = document.add_heading(level=min(int(token.tag[1]), 3))
        elif token.type == "paragraph_open":
            if cells:
                paragraph = cells[-1].paragraphs[0]
            else:
                style = None
                if list_types:
                    style = "List Bullet" if list_types[-1] == "bullet_list_open" else None
                paragraph = document.add_paragraph(style=style)
                if list_item_number is not None:
                    paragraph.add_run(f"{list_item_number}. ")
                    list_item_number = None
        elif token.type == "inline" and paragraph is not None:
            render_inline(paragraph, token)
        elif token.type in {"paragraph_close", "heading_close"}:
            paragraph = None
        elif token.type == "table_open":
            table = document.add_table(rows=0, cols=0)
            table.style = "Table Grid"
        elif token.type in {"thead_open", "tbody_open"}:
            continue
        elif token.type == "tr_open":
            row_cells = []
        elif token.type in {"th_open", "td_open"}:
            row_cells.append([])
        elif token.type == "inline" and table is not None and row_cells:
            row_cells[-1].append(token)
        elif token.type == "tr_close":
            while len(table.columns) < len(row_cells):
                table.add_column(Cm(7))
            row = table.add_row()
            for index, cell_tokens in enumerate(row_cells):
                cell_paragraph = row.cells[index].paragraphs[0]
                for cell_token in cell_tokens:
                    render_inline(cell_paragraph, cell_token)
            row_cells = []
        elif token.type == "table_close":
            table = None
        elif token.type == "hr":
            document.add_paragraph("────────────────────────")
    return document


def section(source, start, end=None):
    if source.count(start) != 1 or (end is not None and source.count(end) != 1):
        raise ValueError(f"Expected a unique legal section: {start}")
    tail = source.split(start, 1)[1]
    return start + (tail.split(end, 1)[0] if end else tail)


def complete_target_privacy(current, target):
    section_a = "## A. Allgemeine Datenschutzinformationen"
    section_b = "## B. Website mypoise.de"
    section_c = "## C. Poise Connect (app.mypoise.de)"
    section_d = "## D. Onlineshop shop.mypoise.de"
    section_e = "## E. Informationen für Fachpersonen"
    subsection_c3 = "### C.3 Termine und Sitzungen"
    subsection_c4 = "### C.4 Nachrichten und E-Mails"
    subsection_c5 = "### C.5 Zugang, Verwaltung und Abrechnung"
    subsection_c6 = "### C.6 Newsletter und technische Funktionen"
    current_c6 = "### C.6 Technische Funktionen"
    target_a = section(target, section_a, section_b)
    roles = target_a.split("> Für einzelne Vorgänge", 1)
    if len(roles) != 2:
        raise ValueError("Missing target privacy responsibility supplement")
    roles_text = "> Für einzelne Vorgänge" + roles[1]
    target_c = section(target, section_c, section_d)
    target_c = target_c.replace(
        section(target_c, subsection_c3, subsection_c4),
        section(current, subsection_c3, subsection_c4),
    )
    target_c = target_c.replace(
        section(target_c, subsection_c4, subsection_c5),
        section(current, subsection_c4, subsection_c5),
    )
    target_c = target_c.replace(
        section(target_c, subsection_c6),
        section(current, current_c6, section_d),
    )
    return (
        target.split(section_a, 1)[0]
        + section(current, section_a, section_b)
        + roles_text
        + section(current, section_b, section_c)
        + target_c
        + section(current, section_d, section_e)
        + section(target, section_e)
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--replace", action="store_true")
    args = parser.parse_args()
    contract = (LEGAL / CONTRACT).read_text(encoding="utf-8")
    if contract.count(CONTRACT_C_HEADING) != 1:
        raise ValueError("Anlage C must occur exactly once in the contract source")
    appendix = contract.split(CONTRACT_C_HEADING, 1)[1]
    appendix_source = (
        "# Einvernehmliche Vergütungsregelung ab 1. Oktober 2026\n\n"
        "zwischen Poise by Linda Leinweber GmbH, Hamberg 21, 4813 Altmünster, "
        "und der nachfolgend bezeichneten Fachperson. Diese Anlage bezieht sich "
        "auf den Kooperations- und Plattformdienstleistungsvertrag mit Anlagen A und B.\n\n"
        + appendix
    )
    privacy_current = (LEGAL / "datenschutzerklaerung-ist-fassung.md").read_text(encoding="utf-8")
    privacy_target = (LEGAL / "datenschutzerklaerung-ziel-fassung.md").read_text(encoding="utf-8")
    documents = {
        "01-kooperationsvertrag-anlagen-abc.docx": contract,
        "02-verguetungsvereinbarung-q4-anlage-c.docx": appendix_source,
        "03-auftragsverarbeitung-toms-und-unterauftragnehmer.docx": (
            LEGAL / "auftragsverarbeitungsvereinbarung-entwurf.md"
        ).read_text(encoding="utf-8"),
        "04-agb-poise-plattform.docx": (
            LEGAL / "agb-dezember-2026-aktualisiert.md"
        ).read_text(encoding="utf-8"),
        "05-datenschutzerklaerung-ist-website-app-shop.docx": privacy_current,
        "06-datenschutzerklaerung-ziel-website-app-shop.docx": complete_target_privacy(
            privacy_current, privacy_target
        ),
    }
    existing = [name for name in documents if (OUTPUT / name).exists()]
    if existing and not args.replace:
        raise SystemExit("Refusing to overwrite: " + ", ".join(existing))
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, source in documents.items():
        convert(source).save(OUTPUT / name)
        print(OUTPUT / name)


if __name__ == "__main__":
    main()