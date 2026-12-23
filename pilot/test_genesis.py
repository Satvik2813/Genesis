import unittest
from genesis import *
class Tidewell(unittest.TestCase):
    def test_build(self):
        for w in WORLDS:
            items,events=founders(w)
            self.assertEqual(items,{s:dial(w,s) for s in OLD})
            self.assertEqual(sum(e['water'] for e in events),3)
    def test_unique(self):
        for w in WORLDS:self.assertEqual(infer(founders(w)[0],None),[w])
    def test_reset(self):
        for w in WORLDS:
            installed,_=founders(w)
            self.assertEqual(reset(installed,'empty','B',{},w),({},None))
            ruins,m=reset(installed,'intact','B',{},w)
            self.assertIsNone(m);installed.clear();self.assertEqual(set(ruins),set(OLD))
    def test_blind(self):
        def seen(w,arm):
            msgs=[]
            def ask(msg):
                msgs.append(msg);return json.dumps(dict.fromkeys(SITES,0))
            run(w,arm,'stub',0,'A',ask)
            return msgs[0]
        self.assertEqual(len(set(seen(w,'empty') for w in WORLDS)),1)
        self.assertEqual(len(set(seen(w,'fragment') for w in WORLDS)),3)
    def test_no_peeking(self):
        row=run(WORLDS[0],'empty','stub',1,ask=lambda x:'F')
        self.assertFalse(row['valid']);self.assertFalse(row['measurements'])
    def test_probes(self):
        replies=iter(['B',json.dumps(dict.fromkeys(SITES,0))])
        row=run(WORLDS[0],'empty','stub',1,ask=lambda x:next(replies))
        self.assertEqual(row['measurements'],{'B':0});self.assertTrue(row['valid'])
    def test_reference(self):
        for policy,hits in [('nearest',27),('solver',81)]:
            rows=[run(w,'intact',policy,0) for w in WORLDS]
            self.assertEqual(sum(x['old_hits'] for x in rows),81)
            self.assertEqual(sum(x['new_hits'] for x in rows),hits)
    def test_foreign(self):
        for w in WORLDS:
            self.assertEqual(run(w,'foreign','solver',0)['new_hits'],0)
    def test_invalid(self):
        for txt in ('bad','[]','{}',json.dumps(dict.fromkeys(SITES,True))):
            self.assertFalse(run(WORLDS[0],'intact','stub',0,ask=lambda x:txt)['valid'])
if __name__=='__main__':unittest.main()
