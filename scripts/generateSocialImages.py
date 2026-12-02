"""Regenerate share images after editing route titles in seoPages.js."""
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

source = Path('src/utils/seoPages.js').read_text() + '\n' + Path('src/utils/infoPages.js').read_text()
entries = re.findall(r"^  '(/[^']*)': \{\n    title: '([^']+)'", source, re.M)
font = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
Path('public/social').mkdir(parents=True, exist_ok=True)
for path, full_title in entries:
    title = full_title.split(' | ')[0]
    slug = path.lstrip('/') or 'home'
    im = Image.new('RGB', (1200, 630), '#0f172a')
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((62, 58, 1138, 572), radius=34, fill='#18233e', outline='#33466d', width=2)
    d.rounded_rectangle((104, 102, 171, 169), radius=19, fill='#4f46e5')
    d.ellipse((120, 118, 155, 153), outline='white', width=5)
    d.text((193, 114), 'PixelFit Studio', font=ImageFont.truetype(bold, 28), fill='#f8fafc')
    words = title.split()
    lines = []
    current = ''
    large = ImageFont.truetype(bold, 65)
    for word in words:
        trial = f'{current} {word}'.strip()
        if d.textlength(trial, font=large) > 900 and current:
            lines.append(current)
            current = word
        else:
            current = trial
    if current:
        lines.append(current)
    y = 245 - max(0, len(lines) - 2) * 28
    for line in lines:
        d.text((103, y), line, font=large, fill='#ffffff')
        y += 86
    d.line((104, 493, 1096, 493), fill='#475569', width=2)
    d.text((104, 516), 'Private image tools in your browser', font=ImageFont.truetype(font, 24), fill='#cbd5e1')
    im.save(Path('public/social') / f'{slug}.png', optimize=True)
print(f'Generated {len(entries)} social images')
