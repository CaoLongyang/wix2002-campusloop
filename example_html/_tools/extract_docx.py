import sys, zipfile, re, os
from xml.etree import ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

def text_of(elem):
    parts = []
    for t in elem.iter():
        if t.tag == W + 't':
            parts.append(t.text or '')
        elif t.tag == W + 'tab':
            parts.append('\t')
        elif t.tag == W + 'br':
            parts.append('\n')
    return ''.join(parts)

def walk(body, out, depth=0):
    for child in body:
        if child.tag == W + 'p':
            style = ''
            pPr = child.find(W + 'pPr')
            if pPr is not None:
                st = pPr.find(W + 'pStyle')
                if st is not None:
                    style = st.get(W + 'val') or ''
                numPr = pPr.find(W + 'numPr')
                if numPr is not None:
                    style = (style + ' [LIST]').strip()
            txt = text_of(child)
            prefix = f'[{style}] ' if style else ''
            out.append(prefix + txt)
        elif child.tag == W + 'tbl':
            out.append('<TABLE>')
            for tr in child.findall(W + 'tr'):
                cells = []
                for tc in tr.findall(W + 'tc'):
                    cells.append(text_of(tc).replace('\n', ' / ').strip())
                out.append(' | '.join(cells))
            out.append('</TABLE>')

def main(path):
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        xml = z.read('word/document.xml')
        root = ET.fromstring(xml)
        body = root.find(W + 'body')
        out = []
        walk(body, out)
        print('\n'.join(out))

if __name__ == '__main__':
    import io
    buf = io.StringIO()
    real = sys.stdout
    sys.stdout = buf
    try:
        main(sys.argv[1])
    finally:
        sys.stdout = real
    with open(sys.argv[2], 'w', encoding='utf-8') as f:
        f.write(buf.getvalue())
