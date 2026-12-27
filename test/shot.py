# captures du site : python3 test/shot.py [webkit|chromium] [largeur hauteur]
from playwright.sync_api import sync_playwright
from PIL import Image
import sys, os, subprocess, time
engine=sys.argv[1] if len(sys.argv)>1 else 'chromium'; W,H=(int(sys.argv[2]),int(sys.argv[3])) if len(sys.argv)>3 else (390,844)
srv=subprocess.Popen(['python3','-m','http.server','8765','-b','127.0.0.1'],cwd=os.getcwd(),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
THREE='/home/claude/village/node_modules/three/build/'
def cdn(route):
    u=route.request.url; n=u.split('/')[-1]; route.fulfill(path=(THREE.replace('build/','examples/jsm/')+u.split('/jsm/')[1]) if '/jsm/' in u else THREE+n,content_type='text/javascript',headers={'access-control-allow-origin':'*'})
err=[]; files=[]
try:
  with sync_playwright() as p:
    b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    mob=W<700; g=b.new_page(viewport={'width':W,'height':H},is_mobile=mob,has_touch=mob)
    g.on('pageerror',lambda e:err.append(str(e))); g.on('console',lambda m:m.type in('error','warning') and err.append(m.text[:300]))
    g.route('https://cdn.jsdelivr.net/**',cdn)
    g.goto('http://127.0.0.1:8765/index.html#hq'); g.wait_for_function('window.__city && __city.info().ready', timeout=120000); g.wait_for_timeout(4000)
    def shot(n,w=2500):
        g.wait_for_timeout(w); f=f'/tmp/s-{n}.png'; g.screenshot(path=f); files.append(f)
    def to(sel,frac=.6): g.evaluate(f'()=>{{document.documentElement.style.scrollBehavior="auto";const e=document.querySelector("{sel}");scrollTo(0,e.offsetTop+(e.offsetHeight-innerHeight)*{frac})}}')
    shot('hero',500)
    for s in ('village','rues'): to('#'+s); shot(s)
    to('#turn',.5); shot('turn')
    for s in ('calepin','buzzer'): to('#'+s); shot(s)
    g.evaluate('scrollTo(0,document.body.scrollHeight)'); shot('fin')
    print(g.evaluate('window.__city&&__city.info()'), 'débord', g.evaluate('document.documentElement.scrollWidth-innerWidth'))
    for s in ('village','rues','calepin','buzzer'):
        to('#'+s); g.wait_for_timeout(500); g.click(f'#{s} [data-demo]'); g.wait_for_timeout(3500); f=f'/tmp/d-{s}.png'; g.screenshot(path=f); files.append(f)
        g.click('#demoClose')
    b.close()
finally: srv.terminate()
cols=7 if W<700 else 3; imgs=[Image.open(f) for f in files]; rows=(len(imgs)+cols-1)//cols
M=Image.new('RGB',(cols*(W+10),rows*(H+10)),'#0f0')
for k,i in enumerate(imgs): M.paste(i,((k%cols)*(W+10),(k//cols)*(H+10)))
M.thumbnail((1900,1900)); M.save(f'/tmp/site-{engine}-{W}.png'); print('ERREURS',sorted(set(err))[:10])
