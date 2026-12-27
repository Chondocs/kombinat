# grandes vues : hero, deux stations, transition
from playwright.sync_api import sync_playwright
from PIL import Image
import subprocess, time, sys
W,H=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (390,844)
srv=subprocess.Popen(['python3','-m','http.server','8767','-b','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
def cdn(r): u=r.request.url; r.fulfill(path=('/home/claude/village/node_modules/three/examples/jsm/'+u.split('/jsm/')[1]) if '/jsm/' in u else '/home/claude/village/node_modules/three/build/'+u.split('/')[-1],content_type='text/javascript',headers={'access-control-allow-origin':'*'})
err=[]; files=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':W,'height':H},is_mobile=W<700,has_touch=W<700); g.route('https://cdn.jsdelivr.net/**',cdn); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto('http://127.0.0.1:8767/index.html#hq'); g.wait_for_function('window.__city && __city.info().ready', timeout=120000); g.wait_for_timeout(4000); g.evaluate('document.documentElement.style.scrollBehavior="auto"')
    def shot(n):
        f=f'/tmp/l{n}.png'; g.screenshot(path=f); files.append(f)
    shot(0)
    for n,s in ((1,'village'),(2,'buzzer')):
        g.evaluate(f'()=>{{const e=document.querySelector("#{s}");scrollTo(0,e.offsetTop+(e.offsetHeight-innerHeight)*.6)}}'); g.wait_for_timeout(900 if n==1 else 6000); shot(n)
        if n==1: g.wait_for_timeout(5000); shot(9)
    g.evaluate('scrollTo(0,document.querySelector("#fin").offsetTop-innerHeight*.35)'); g.wait_for_timeout(8000); shot(3)
    b.close()
finally: srv.terminate()
M=Image.new('RGB',(len(files)*(W+10),H),'#0f0')
for k,f in enumerate(files): M.paste(Image.open(f),(k*(W+10),0))
M.save('/tmp/look.png'); print('ERREURS',err[:5])
