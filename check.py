import time
from playwright.sync_api import sync_playwright
U='https://nada-planner.github.io/'
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context('/tmp/prof',channel='chrome',headless=False,viewport={'width':390,'height':844},timezone_id='Asia/Muscat',permissions=['notifications'],ignore_default_args=['--disable-background-networking','--disable-sync','--disable-component-update'])
    g=c.new_page();g.on('console',lambda m:print('console',m.type,m.text));g.on('pageerror',lambda e:print('err',e))
    g.on('response',lambda r:'workers.dev' in r.url and print(r.request.method,r.status,r.url))
    g.on('requestfailed',lambda r:print('failed',r.url,r.failure))
    g.goto(U);g.wait_for_timeout(5000)
    g.fill('#new-home','تجربة الإشعار');g.press('#new-home','Enter');g.click('main [data-a=edit]')
    d,t=g.evaluate("(()=>{const x=new Date(Date.now()+18e4);return [x.toLocaleDateString('en-CA'),x.toTimeString().slice(0,5)]})()")
    g.fill('#e-d',d);g.fill('dialog input[type=time]',t);g.click('dialog .p');print('task',d,t)
    g.click('nav [data-v=look]');g.click('[data-v=notify]');print('button',g.locator('[data-a=pon]').count())
    g.click('[data-a=pon]');g.wait_for_timeout(12000);print(g.locator('main section').first.inner_text())
    print('endpoint',g.evaluate("(async()=>{const s=await(await navigator.serviceWorker.ready).pushManager.getSubscription();return s&&new URL(s.endpoint).host})()"))
    # leave the planner: only the background worker can show it now
    q=c.new_page();g.goto('about:blank');ok=0
    for i in range(30):
        time.sleep(10)
        w=[x for x in c.service_workers if 'nada' in x.url]
        for x in w:
            try:
                n=x.evaluate("async()=>(await self.registration.getNotifications()).map(n=>[n.title,n.body])")
                if n:print('RECEIVED',time.strftime('%H:%M:%S'),n);ok=1
            except Exception as e:pass
        if ok:break
    if not ok:
        g.goto(U);g.wait_for_timeout(3000);print('late',g.evaluate("(async()=>(await(await navigator.serviceWorker.ready).getNotifications()).map(n=>[n.title,n.body]))()"))
    # clean up the test device
    g.goto(U);g.wait_for_timeout(3000);g.click('nav [data-v=look]');g.click('[data-v=notify]');g.click('[data-a=poff]');g.wait_for_timeout(4000);c.close()
