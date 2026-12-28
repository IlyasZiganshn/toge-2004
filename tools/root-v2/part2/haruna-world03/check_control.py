"""Replay the 01/02 control-route QA with World 03 as the second target; no assertions removed."""
from pathlib import Path
import argparse,sys
from build_world03 import HERE,NAME,once
p=HERE.parents[3]/'qa/haruna-network/check-control-regression.py'
source=once(p.read_text(),"new='root-v2-part2-shakemachi-02'",'new='+repr(NAME))
exec(compile(source,str(p),'exec'),{'__name__':'__main__','__file__':str(p)})
