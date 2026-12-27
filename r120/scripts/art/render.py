import sys; PICK=sys.argv[2:]; OUT=sys.argv[1]
exec(open('/tmp/art/draw.py').read())
import time,traceback; T=time.time(); RES=(480,360) if OUT=='low' else (840,630); os.makedirs('/tmp/art/'+OUT,exist_ok=True)
for s in PICK or list(M):
    try: j=movement(s,f'/tmp/art/{OUT}/{s}.png',RES,12 if OUT=='low' else 20); json.dump(j,open(f'/tmp/art/{OUT}/{s}.json','w'))
    except Exception: print('FAIL',s); traceback.print_exc()
print('N',len(M),'T',time.time()-T)
