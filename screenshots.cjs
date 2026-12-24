const {chromium} = require('playwright-core');
const fs = require('node:fs');
(async () => {
  fs.mkdirSync('docs/gallery', {recursive:true});
  const browser = await chromium.launch({channel:'msedge', headless:true});
  try {
    for (const [i, role] of ['Owner','Sales','Staff','Finance','Client'].entries()) {
      const p = await browser.newPage({viewport:{width:1440,height:960}});
      p.setDefaultTimeout(6000);
      await p.goto('http://localhost:8790');
      await p.locator('[name=Email]').fill(role.toLowerCase()+'@example.org');
      await p.locator('[name=Password]').fill('Preview-'+role+'-'+(71+i));
      await p.getByRole('button',{name:'Sign in',exact:true}).click();
      await p.locator('h1').filter({hasNotText:/sign in|welcome/i}).first().waitFor();
      await p.locator('[name=Password]').first().waitFor({state:'hidden'});
      console.log(role, await p.locator('h1').allTextContents());
      const shot = async name => {
        await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode()))});
        await p.screenshot({path:'docs/gallery/'+name+'.png',animations:'disabled'});
      };
      if (!i) {
        await shot('overview');
        await p.setViewportSize({width:390,height:844});
        await shot('mobile');
        await p.setViewportSize({width:1440,height:960});
        for (const name of ['Sales','Forecast','Money','Work','Invoices']) {
          await p.locator('nav').getByRole('button',{name,exact:true}).click();
          await p.getByRole('heading',{level:1,name,exact:true}).waitFor();
          await shot(name.toLowerCase());
        }
      }
      if(role==='Client') {
        await shot('portal');
        await p.getByRole('button',{name:'View invoice'}).click();
        await p.getByText('DEMO-001',{exact:false}).last().waitFor();
        await shot('invoice');
      }
      await p.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

