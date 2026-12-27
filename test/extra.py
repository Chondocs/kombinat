# transition panne/plan, tournesols, bureau, mouvement réduit, clics au hasard
from playwright.sync_api import sync_playwright
from PIL import Image
import subprocess, time, random
srv=subprocess.Popen(['python3','-m','http.server','8766','-b','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
def cdn(r): u=r.request.url; r.fulfill(path=('/home/claude/village/node_modules/three/examples/jsm/'+u.split('/jsm/')[1]) if '/jsm/' in u else '/home/claude/village/node_modules/three/build/'+u.split('/')[-1],content_type='text/javascript',headers={'access-control-allow-origin':'*'})
err=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    def page(**k):
        g=b.new_page(**k); g.route('https://cdn.jsdelivr.net/**',cdn); g.on('pageerror',lambda e:err.append(str(e)))
        g.goto('http://127.0.0.1:8766/index.html#hq',timeout=150000); g.wait_for_function('window.__city && __city.info().ready', timeout=120000); g.wait_for_timeout(3000); g.evaluate('document.documentElement.style.scrollBehavior="auto"'); return g
    g=page(viewport={'width':1366,'height':768}); g.screenshot(path='/tmp/x0.png')
    files=['/tmp/x0.png']
    for i,f in enumerate((.30,.36,.42,.5)):
        g.evaluate(f'scrollTo(0,(document.querySelector("#fin").offsetTop-innerHeight*.4)*{f})'); g.wait_for_timeout(4000); g.screenshot(path=f'/tmp/x{i+1}.png'); files.append(f'/tmp/x{i+1}.png')
    for x,y in ((500,600),(800,650),(900,560),(300,620)): g.mouse.click(x,y)
    g.wait_for_timeout(2500); g.screenshot(path='/tmp/x5.png'); files.append('/tmp/x5.png')
    g.close()
    r=page(viewport={'width':390,'height':844},reduced_motion='reduce'); r.evaluate('scrollTo(0,document.body.scrollHeight*.5)'); r.wait_for_timeout(2500); r.screenshot(path='/tmp/xr.png')
    r.close()
    m=page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); random.seed(3)
    for i in range(60):
        try:
            a=random.random()
            if a<.45: m.evaluate(f'scrollTo(0,document.body.scrollHeight*{random.random()})')
            elif a<.9: m.mouse.click(random.randint(5,385),random.randint(5,840))
            else: m.keyboard.press(random.choice(['Tab','Enter','Escape']))
            m.wait_for_timeout(120)
        except Exception as e: err.append('clic '+str(e)[:100])
    print('après clics au hasard', m.url, m.evaluate('[innerWidth,!!window.__city&&__city.info().frames]'))
    b.close()
finally: srv.terminate()
M=Image.new('RGB',(3*1376,2*778),'#0f0')
for k,f in enumerate(files): M.paste(Image.open(f),((k%3)*1376,(k//3)*778))
M.thumbnail((1900,1900)); M.save('/tmp/x.png'); print('ERREURS',sorted(set(err))[:10])
