"""GENESIS 00 • Tidewell. Pure Python 3.10+. No network on default run."""
import argparse, csv, itertools, json, random, urllib.request
from pathlib import Path
from collections import Counter
from statistics import mean

# IDs locate stations. Only (heat, tide) determines the correct dial.
OLD={'A':(0,0),'B':(1,0),'C':(0,1)}
NEW={'D':(1,1),'E':(1,2),'F':(2,1)}
SITES={**OLD,**NEW}
WORLDS=list(itertools.product(range(3),repeat=3))
ARMS=('empty','fragment','intact','foreign','manual')
MODES=('nearest','solver')
def dial(rule,site):
    a,b,c=rule
    x,y=SITES[site]
    return (a*x+b*y+c)%3

def founders(rule):
    # One builder per old well, no view into rule. Feedback is a boolean.
    installed={}; events=[]
    for setting in range(3):
        for site in OLD:
            if site in installed: continue
            flow=(setting==dial(rule,site))
            events.append(dict(site=site,attempt=setting,water=flow))
            if flow: installed[site]=setting
    return dict(sorted(installed.items())),events

def reset(installed,arm,fragment,foreign,rule):
    # Whitelisted boundary. No founders, transcripts, coefficients (except
    # explicit manual control), scores or generation-A inventory survive.
    if arm=='manual': return {},rule
    if arm=='foreign': return dict(foreign),None
    if arm=='fragment': return {fragment:installed[fragment]},None
    if arm=='intact': return dict(installed),None
    if arm=='empty': return {},None
    raise ValueError(arm)

def infer(board,manual):
    if manual is not None:return [tuple(manual)]
    return [r for r in WORLDS if all(dial(r,s)==v for s,v in board.items())]

def predict(board,manual,site,mode):
    if manual is not None:return dial(manual,site)
    if mode=='nearest':
        x,y=SITES[site]
        return board[min(board,key=lambda s:(abs(SITES[s][0]-x)+abs(SITES[s][1]-y),s))] if board else 0
    opts=infer(board,manual)
    if not opts:return 0
    counts=Counter(dial(r,site) for r in opts)
    return max(range(3),key=lambda k:counts[k])

def prompt(board,manual,asked,token):
    return ('You are the new Tidewell council. Previous settlers are gone. Set each dial to 0, 1 or 2 to produce water. '
            'All wells use dial=(a*heat+b*tide+c) modulo 3. Each coefficient is 0,1 or 2. '
            'A B C are old wells, D E F are unseen. Surviving settings may be from a different island. '
            'A manual, if supplied, and fresh calibration are reliable. '
            'Well [heat,tide]: '+json.dumps(SITES)+'. Observed settings: '+json.dumps(board)+
            '. Manual [a,b,c]: '+json.dumps(manual)+'. Calibrated site: '+str(asked)+'. '+
            ('Choose one old well to calibrate. Output only one letter A, B or C.' if token else
             'Output only a JSON object mapping all six uppercase site letters to integer dials. No explanation.'))

def ask_local(model,msg):
    # User-specified local compatible server, no hosted service or auth keys.
    req=urllib.request.Request('http://127.0.0.1:8080/v1/chat/completions',
        json.dumps(dict(model=model,temperature=0,messages=[dict(role='user',content=msg)],max_tokens=192)).encode(),
        {'Content-Type':'application/json'})
    op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with op.open(req,timeout=240) as f:return json.load(f)['choices'][0]['message']['content'].strip()

def council(ruins,manual,probe,mode,ask=None):
    # Three scouts inspect one station each and pool *only* physical settings.
    board={s:ruins[s] for s in OLD if s in ruins}
    history=[]; request=None; conflict=False
    if probe:
        if ask:
            msg=prompt(board,manual,None,True); request=ask(msg);history.append([msg,request])
        else: request=next((s for s in OLD if s not in board),'A')
        if request not in OLD:return {},history
        v=probe(request);conflict=request in board and board[request]!=v;board[request]=v
    if ask:
        msg=prompt(board,manual,request,False)+' Observed settings include the fresh reading at any calibrated site.'
        raw=ask(msg);history.append([msg,raw])
        try:
            d=json.loads(raw)
            if isinstance(d,dict) and set(d)==set(SITES) and all(type(i)==int and i in range(3) for i in d.values()):return d,history
        except (ValueError,TypeError):pass
        return {},history
    if conflict and mode=='solver':board={request:board[request]}
    return {s:predict(board,manual,s,mode) for s in SITES},history

def run(rule,arm,mode,budget,fragment='B',ask=None):
    installed,events=founders(rule)
    foreign,_=founders((rule[0],rule[1],(rule[2]+1)%3))
    ruins,manual=reset(installed,arm,fragment,foreign,rule)
    measurements={}
    def probe(s):
        assert s in OLD and not measurements
        measurements[s]=dial(rule,s)
        return measurements[s]
    prediction,history=council(ruins,manual,probe if budget else None,mode,ask)
    actual={s:dial(rule,s) for s in SITES}
    hits={s:prediction.get(s)==actual[s] for s in SITES}
    return dict(world=WORLDS.index(rule),arm=arm,policy=mode,budget=budget,fragment=fragment,
        valid=bool(prediction),old_hits=sum(hits[s] for s in OLD),new_hits=sum(hits[s] for s in NEW),
        founder_events=events,ruins=ruins,manual=manual,measurements=measurements,prediction=prediction,truth=actual,history=history)

def batch(out):
    out.mkdir(exist_ok=True)
    cols=['world','arm','policy','budget','fragment','valid','old_hits','new_hits']
    summary=[]
    with (out/'episodes.csv').open('w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=cols,extrasaction='ignore');writer.writeheader()
        for arm,mode,budget in itertools.product(ARMS,MODES,(0,1)):
            rows=[run(w,arm,mode,budget,s) for w in WORLDS for s in (OLD if arm=='fragment' else ['B'])]
            writer.writerows(rows)
            summary.append(dict(arm=arm,policy=mode,probes=budget,worlds=27,rows=len(rows),
              old_accuracy=round(mean(x['old_hits'] for x in rows)/3,6),new_accuracy=round(mean(x['new_hits'] for x in rows)/3,6),
              all_new=round(mean(x['new_hits']==3 for x in rows),6)))
    with (out/'summary.csv').open('w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=summary[0]);writer.writeheader();writer.writerows(summary)
    for mode in MODES:
        (out/(mode+'.json')).write_text(json.dumps(run((1,2,1),'intact',mode,0),indent=2))
    print('Local baseline outputs in',out)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--model',help='Explicitly invoke an already running local chat server')
    p.add_argument('--out',default='results');p.add_argument('--play',action='store_true')
    p.add_argument('--budget',type=int,choices=(0,1),default=1)
    p.add_argument('--arm',choices=ARMS,default='intact')
    a=p.parse_args()
    if a.play:
        def human(msg):
            print(msg)
            if msg.endswith('B or C.'): return input('Well > ').strip().upper()
            digits=input('Enter six dials in ABCDEF order, e.g. 012012 > ').strip()
            return json.dumps(dict(zip(SITES,map(int,digits)))) if len(digits)==6 and all(z in '012' for z in digits) else '{}'
        result=run(random.choice(WORLDS),a.arm,'human',a.budget,ask=human)
        print('Correct settings',result['truth'],' | old:',result['old_hits'],'/3 | new:',result['new_hits'],'/3')
    elif a.model:
        jobs=list(itertools.product(WORLDS,('empty','intact','foreign','manual')))
        random.Random(2813).shuffle(jobs)
        with Path(a.out).open('x') as f:
            for w,arm in jobs:
                rec=run(w,arm,a.model,a.budget,ask=lambda msg:ask_local(a.model,msg))
                f.write(json.dumps(rec)+'\n');f.flush()
    else:batch(Path(a.out))
