import base64,threading,http.server,functools,traceback
from playwright.sync_api import sync_playwright
import sys
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',8123),H).serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.webkit.launch();print('ENGINE webkit',b.version)
    for tag,u in(('old','http://127.0.0.1:8123/old.html'),('new','http://127.0.0.1:8123/site/index.html')):
        d=dict(p.devices['iPhone X']);c=b.new_context(**d,locale='ar',timezone_id='Asia/Muscat');g=c.new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)))
        S=lambda n:[print('SHOT',tag,n,x[i:i+3000]) for x in [base64.b64encode(g.screenshot(type='jpeg',quality=45)).decode()] for i in range(0,len(x),3000)]
        try:
            g.goto(u);g.wait_for_timeout(1500);S('home')
            bg=lambda s:g.evaluate("s=>getComputedStyle(document.querySelector(s)).backgroundColor",s)
            print(tag,'today button',bg('main .go'),'bubble',bg('#talk'))
            g.click('nav [data-v=look]');g.wait_for_timeout(300);S('look')
            for i in range(8):g.click(f'[data-a=set][data-k=acc][data-i="{i}"]');g.wait_for_timeout(80);print(tag,'accent',i,bg('.seg button[aria-pressed=true]'),g.evaluate("getComputedStyle(document.querySelector('nav [aria-current]')).color"))
            if tag=='new':
                g.click('nav [data-v=today]');g.fill('#new-day','مهمة');g.press('#new-day','Enter');g.click('main [data-a=tick]');g.wait_for_timeout(500);S('today')
                g.click('main [data-a=edit]');g.wait_for_timeout(300);print('dialog open',g.evaluate("!!document.querySelector('dialog[open]')"));S('edit');g.click('dialog [data-a=close]')
                for v in('calendar','habits'):g.click(f'nav [data-v={v}]');g.wait_for_timeout(200);S(v)
                g.click('nav [data-v=home]')
                for v in('journey','pearls','goals','occasions','notes'):g.click(f'main [data-v={v}]');g.wait_for_timeout(150);print(v,len(g.inner_text('main')));g.click('nav [data-v=home]')
        except Exception:traceback.print_exc(file=sys.stdout)
        print(tag,'errors',er)
