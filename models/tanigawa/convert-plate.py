"""Export the just-baked straight-alpha RGBA plate without changing its UV bounds."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parent
Image.open(root/'forest-plate.png').convert('RGBA').save(root/'forest-plate.webp',format='WEBP',quality=89,method=5)
