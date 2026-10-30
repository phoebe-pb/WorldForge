"""Compose only actual pixels from the user's three native screenshots."""
from pathlib import Path
import hashlib
import json
import shutil
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[1]
RAW = OUT / 'original-screenshots'
FIG = OUT / 'figures'
RAW.mkdir(exist_ok=True)
FIG.mkdir(exist_ok=True)
sources = {
    'frontend': Path('C:/Users/THINKPAD/AppData/Local/Temp/codex-clipboard-a4cc4e0c-f72b-4996-b296-0791fc3da0f1.png'),
    'before': Path('C:/Users/THINKPAD/AppData/Local/Temp/codex-clipboard-de74460d-0ee6-4014-902a-05dadc5eb4a1.png'),
    'after': Path('C:/Users/THINKPAD/AppData/Local/Temp/codex-clipboard-cc136aa2-44c5-404d-91f1-173d3192b1da.png'),
}
manifest = {'origin': 'User-supplied real terminal screenshots from 30 October 2026.',
    'editing': 'Original files retained byte-for-byte; figures crop/scale/paste existing pixels. Labels are outside screenshot crops. No terminal text was reconstructed.',
    'originals': {}, 'executions': {}, 'crops': {}}
for name, source in sources.items():
    target = RAW / f'{name}.png'
    shutil.copyfile(source, target)
    manifest['originals'][name] = {'path': target.relative_to(OUT).as_posix(),
        'sha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'size': Image.open(target).size}
    run = json.loads((OUT / 'native' / f'{name}-run.json').read_text(encoding='utf-8'))
    assert hashlib.sha256((OUT / 'native' / f'{name}.log').read_bytes()).hexdigest() == run['log_sha256']
    manifest['executions'][name] = run

front = json.loads((OUT / 'native/frontend.json').read_text(encoding='utf-8'))
assert front['numPassedTests'] == front['numTotalTests'] == 795 and front['numFailedTests'] == front['numPendingTests'] == 0
assert len(front['testResults']) == 45
before_cases = ET.parse(OUT / 'native/before.xml').getroot().findall('.//testcase')
after_cases = ET.parse(OUT / 'native/after.xml').getroot().findall('.//testcase')
assert len(before_cases) == len(after_cases) == 52
assert sum(c.find('failure') is not None for c in before_cases) == 13
assert not any(c.find('error') is not None or c.find('skipped') is not None for c in before_cases)
assert not any(c.find('failure') is not None or c.find('error') is not None or c.find('skipped') is not None for c in after_cases)
assert {(c.get('classname'), c.get('name')) for c in before_cases} == {(c.get('classname'), c.get('name')) for c in after_cases}

images = {name: Image.open(RAW / f'{name}.png').convert('RGB') for name in sources}
front_box = (0, 450, 1240, images['frontend'].height)
images['frontend'].crop(front_box).save(FIG / 'figure-1-frontend-terminal.png')
manifest['crops']['figure-1-frontend-terminal.png'] = {'source': 'frontend', 'rectangle': front_box, 'scale': 1}

font = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 38)
small = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 25)
boxes = {'before': (0, 706, 285, 734), 'after': (0, 230, 135, 262)}
body = Image.new('RGB', (1800, 260), 'white')
draw = ImageDraw.Draw(body)
for i, (name, revision) in enumerate([('before', '3f0ea82'), ('after', 'de49337')]):
    x = 20 + i * 890
    draw.text((x + 15, 10), f'{name.title()}: {revision}', font=font, fill='#243c50')
    draw.rectangle((x, 73, x + 870, 201), fill='#0c0c0c')
    crop = images[name].crop(boxes[name])
    crop = crop.resize((crop.width * 2, crop.height * 2), Image.Resampling.LANCZOS)
    body.paste(crop, (x + (870 - crop.width) // 2, 104))
draw.text((35, 220), 'Actual terminal result-line crops; full screenshots are retained in Appendix T.', font=small, fill='#465d6d')
body.save(FIG / 'figure-2-bug-fix-comparison.png')
manifest['crops']['figure-2-bug-fix-comparison.png'] = {'before': boxes['before'], 'after': boxes['after'], 'scale': 2}

width = max(images['before'].width, images['after'].width)
full = Image.new('RGB', (width * 2 + 60, max(images['before'].height, images['after'].height) + 75), 'white')
draw = ImageDraw.Draw(full)
for i, (name, revision) in enumerate([('before', '3f0ea82'), ('after', 'de49337')]):
    x = 15 + i * (width + 30)
    draw.text((x, 10), f'{name.title()}: {revision}', font=font, fill='#243c50')
    full.paste(images[name], (x, 65))
full.save(FIG / 'figure-2-full-terminal-comparison.png')
(OUT / 'screenshot-provenance.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
print('Verified 795 frontend passes and identical focused cases: 39/13 -> 52/0. Saved Figure 1, compact Figure 2, full comparison and original images.')
