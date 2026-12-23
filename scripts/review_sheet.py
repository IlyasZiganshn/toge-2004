"""Usage: python scripts/review_sheet.py qa/production-review"""
from PIL import Image
from pathlib import Path
import json,sys
out=Path(sys.argv[1])
sheet=Image.new("RGB",(800,1125))
for j,f in enumerate(json.loads((out/'stills.json').read_text())['frames']):
 sheet.paste(Image.open(out/f['file']).resize((400,225)),(400*(j%2),225*(j//2)))
sheet.save(out/'sheet.jpg',quality=95)
im=Image.new("RGB",(800,1125))
for j,name in enumerate(['start','0','1','2','3']):
 for i,p in enumerate(['coast/reference','clean']):
  im.paste(Image.open(out/(p+'-'+name+'.jpg')).resize((400,225)),(i*400,j*225))
im.save(out/'coast-pair.jpg',quality=94)
