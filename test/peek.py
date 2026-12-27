# aperçu rapide du décor : python3 test/peek.py [largeur hauteur] [positions…]
from playwright.sync_api import sync_playwright
from PIL import Image
import subprocess, time, sys
W,H=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (390,844)
spots=sys.argv[3:] or ['hero','village','calepin','fin']
srv=subprocess.Popen(['python3','-m','http.server','8769','-b','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
def cdn(r):
    u=r.request.url; base='/home/claude/village/node_modules/three/'
    r.fulfill(path=base+('examples/jsm/'+u.split('/jsm/')[1] if '/jsm/' in u else 'build/'+u.split('/')[-1]),content_type='text/javascript',headers={'access-control-allow-origin':'*'})
err=[]; files=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':W,'height':H},is_mobile=W<700,has_touch=W<700); g.route('https://cdn.jsdelivr.net/**',cdn)
    g.on('pageerror',lambda e:err.append(str(e))); g.on('console',lambda m:m.type=='error' and err.append(m.text[:900]))
    g.goto('http://127.0.0.1:8769/index.html#hq'); t=time.time()
    g.wait_for_function('window.__city && __city.info().ready || document.body.classList.contains("nogl")',timeout=150000); print('chargé en',round(time.time()-t,1))
    g.evaluate('document.documentElement.style.scrollBehavior="auto"')
    import os
    if os.environ.get('NU'): g.add_style_tag(content='main,.pop,#popups,#hud{visibility:hidden}')
    for n in spots:
        if n=='fin': g.evaluate('scrollTo(0,document.querySelector("#fin").offsetTop)')
        elif n!='hero': g.evaluate(f'()=>{{const e=document.querySelector("#{n}");scrollTo(0,e.offsetTop+e.offsetHeight*.5-innerHeight*.5)}}')
        g.wait_for_timeout(1500)
        g.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        f=f'/tmp/p-{n}.png'; g.screenshot(path=f,timeout=120000); files.append(f); print(n,g.evaluate('__city.info()')); n=='hero' and print(g.evaluate('__city.heavy()'))
    b.close()
finally: srv.terminate()
if files:
    M=Image.new('RGB',(len(files)*(W+10),H),'#0f0')
    for k,f in enumerate(files): M.paste(Image.open(f),(k*(W+10),0))
    M.save('/tmp/peek.png')
print('ERREURS',err[:4])
