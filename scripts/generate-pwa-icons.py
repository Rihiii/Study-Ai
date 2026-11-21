from pathlib import Path
import cairosvg

root = Path(__file__).resolve().parents[1]
source = root / "public" / "studyai-logo.svg"
outputs = [
    ("apple-touch-icon.png", 180),
    ("pwa-192x192.png", 192),
    ("pwa-512x512.png", 512),
]
for filename, size in outputs:
    cairosvg.svg2png(
        url=str(source),
        write_to=str(root / "public" / filename),
        output_width=size,
        output_height=size,
    )
    print(f"Generated public/{filename} ({size}x{size})")
