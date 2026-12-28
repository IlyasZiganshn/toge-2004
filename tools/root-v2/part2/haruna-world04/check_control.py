"""Replay existing menu/control regression on the new candidate."""
from build_world04 import HERE,NAME,once
p=HERE.parents[3]/'qa/haruna-network/check-control-regression.py'
s=once(p.read_text(),"new='root-v2-part2-shakemachi-02'",'new='+repr(NAME))
exec(compile(s,str(p),'exec'),{'__name__':'__main__','__file__':str(p)})
