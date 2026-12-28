"""Independent checks using the pinned source, not the mesh/runtime. No downloads or GIS deps."""
import hashlib,json,math,pathlib,subprocess,sys,tempfile,unittest
P=pathlib.Path(__file__).resolve().parent
def js(n):return json.loads((P/n).read_text())
class Checks(unittest.TestCase):
    @classmethod
    def setUpClass(c):
        c.osm=js('osm-snapshot.json');c.net=js('haruna-road.json');c.grid=js('terrain-grid.json')
    def test_graph_topology(self):
        e={a['id']:a for a in self.net['edges']};self.assertEqual(set(e),{'inbound','lake','shrine'})
        self.assertEqual(len(self.net['nodes']),4);j=[0,0,0]
        self.assertEqual(e['inbound']['to'],'junction');self.assertEqual(e['inbound']['points'][-1],j)
        for role in ['lake','shrine']:
            self.assertEqual(e[role]['from'],'junction');self.assertEqual(e[role]['points'][0],j)
        # Actual turn handedness, east/north coordinates: positive cross is left.
        def d(p,q):return q[0]-p[0],q[2]-p[2]
        inc=d(e['inbound']['points'][-2],j)
        turn=lambda role:inc[0]*d(j,e[role]['points'][1])[1]-inc[1]*d(j,e[role]['points'][1])[0]
        self.assertGreater(turn('lake'),0);self.assertLess(turn('shrine'),0)
    def test_pin_and_unique_native_edges(self):
        n=self.osm['nodes'];w=self.osm['ways']
        self.assertEqual((len(n),len(w)),(83,5)); self.assertTrue(all(x['timestamp']<=self.osm['snapshot'] for x in [*n.values(),*w.values()]))
        self.assertEqual(n['922090491']['version'],4)
        self.assertEqual([(k,v['version']) for k,v in sorted(w.items())],[('197005594',4),('198364672',4),('198364673',4),('198364674',4),('215296699',6)])
        intervals=[tuple(sorted((a,b))) for v in w.values() for a,b in zip(v['nodes'],v['nodes'][1:])]
        self.assertEqual(len(intervals),len(set(intervals)))
        self.assertEqual(set(n),{p for k in intervals for p in k})
    def test_lengths_and_surface(self):
        total=0
        for e in self.net['edges']:
            ds=[math.hypot(b[0]-a[0],b[2]-a[2]) for a,b in zip(e['points'],e['points'][1:])]
            grade=[abs(b[1]-a[1])/d for d,(a,b) in zip(ds,zip(e['points'],e['points'][1:]))]
            self.assertLess(max(ds),5.002);self.assertGreater(min(ds),.1);self.assertLess(max(grade),.151)
            self.assertAlmostEqual(e['lengthM'],sum(ds),delta=.00051);self.assertLessEqual(sum(ds),e['surfaceLengthM']+.001)
            total+=sum(ds)
        self.assertAlmostEqual(total,self.net['uniqueHorizontalM'],delta=.002)
        # Independent spherical great-circle length from unprojected source nodes,
        # allowing small Earth model (sphere vs WGS84 local scale) and rounding differences.
        def gc(u,v):
            a,b=self.osm['nodes'][u],self.osm['nodes'][v];ra=math.radians
            h=math.sin(ra(b['lat']-a['lat'])/2)**2+math.cos(ra(a['lat']))*math.cos(ra(b['lat']))*math.sin(ra(b['lon']-a['lon'])/2)**2
            return 12742017.6*math.asin(math.sqrt(h))
        sphere=sum(gc(i,j) for w in self.osm['ways'].values() for i,j in zip(w['nodes'],w['nodes'][1:]))
        self.assertLess(abs(total-sphere),4)
    def test_terrain_grid(self):
        g=self.grid;self.assertEqual(len(g['heights']),g['cols']*g['rows']);self.assertTrue(all(math.isfinite(v) for v in g['heights']))
        self.assertGreater(max(g['heights'])-min(g['heights']),100);self.assertEqual(g['origin'],self.net['origin'])
        for e in self.net['edges']:
            for x,h,n in e['points']:
                self.assertGreaterEqual(x-g['x0'],149.9); self.assertGreaterEqual(n-g['n0'],149.9)
                self.assertGreaterEqual(g['x0']+(g['cols']-1)*g['step']-x,149.9);self.assertGreaterEqual(g['n0']+(g['rows']-1)*g['step']-n,149.9)
    def test_offline_rebuild_bytes(self):
        with tempfile.TemporaryDirectory() as t:
            subprocess.run([sys.executable,str(P/'derive.py'),'--out',t],check=True,stdout=subprocess.DEVNULL)
            for n in ['terrain-grid.json','haruna-road.json']:self.assertEqual((P/n).read_bytes(),(pathlib.Path(t)/n).read_bytes())
if __name__=='__main__':unittest.main()
