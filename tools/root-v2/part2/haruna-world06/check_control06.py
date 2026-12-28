"""Compare unchanged game controls on the actual W05 and W06 shipped bootstrap."""
import argparse,json,sys
from pathlib import Path
from build_world06 import HERE,BASE,NAME,PINS,module
def check(parent,candidate):
    c=module('w06_control_fixture','../haruna-world05/check_control.py')
    c.BASE,c.NAME,c.PINS=BASE,NAME,PINS
    return c.test(parent,candidate)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('prior',type=Path);p.add_argument('mirror',type=Path)
    a=p.parse_args();print(json.dumps(check(a.prior.resolve(),a.mirror.resolve()),indent=2))
