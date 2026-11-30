// Record genuine UI actions at their natural speed. Setup is trimmed from final clips.
import { chromium, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const root='.local/submission';
await fs.mkdir(`${root}/recordings`,{recursive:true});
const browser=await chromium.launch({headless:true});const clips=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function record(name,profile,duration,actions){
 const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1,recordVideo:{dir:`${root}/recordings`,size:{width:1440,height:960}}});
 const created=performance.now();const page=await context.newPage();
 await page.goto('http://127.0.0.1:3000');await expect(page.getByRole('button',{name:'Start a conversation',exact:true})).toBeEnabled();
 if(profile){await page.getByRole('button',{name:'Demo controls',exact:true}).click();await page.getByLabel('Operator token').fill('local-demo-only');await page.getByRole('button',{name:'Unlock local controls'}).click();await page.getByLabel('Fictional scenario').selectOption(profile);await page.getByRole('button',{name:'Open seeded scenario'}).click();await page.getByRole('button',{name:'Find a possible pathway'}).waitFor();}
 if(name==='ram'){await page.getByRole('button',{name:'Find a possible pathway'}).click();await page.getByLabel('I permit checking these synthetic documents.').check();for(const label of ['id card','land record'])await page.getByRole('button',{name:new RegExp(`${label} Select synthetic sample`)}).click();}
 if(name==='tenant')await page.getByRole('button',{name:'Find a possible pathway'}).click();
 await sleep(1500);const start=performance.now();const trimStart=(start-created)/1000;
 for(const [second,action] of actions){await sleep(Math.max(0,start+second*1000-performance.now()));await action(page);}
 await sleep(Math.max(0,start+duration*1000-performance.now()));
 const video=page.video();await context.close();const path=`${root}/recordings/${name}.webm`;await video.saveAs(path);
 clips.push({name,path,trimStart,duration});console.log(`Recorded ${name}: ${duration}s`);
}
await record('welcome',null,27.53,[]);
await record('online','ANITA_ONLINE',56.77,[
 [11.28,p=>p.getByRole('button',{name:'Find a possible pathway'}).click()],
 [20.30,async p=>{await p.getByLabel('I permit checking these synthetic documents.').check();for(const n of ['id card','land record','bank reference'])await p.getByRole('button',{name:new RegExp(`${n} Select synthetic sample`)}).click();}],
 [31.47,p=>p.getByRole('button',{name:'Prepare draft',exact:true}).click()],
 [36.27,p=>p.getByRole('button',{name:'Review submission permissions'}).click()],
 [40.80,p=>p.getByRole('button',{name:'Yes, I confirm this step'}).click()],
 [43.10,p=>p.getByRole('button',{name:'Yes, I confirm this step'}).click()],
 [50.10,async p=>{await p.getByRole('button',{name:'Yes, send this demo'}).click();await p.getByText(/^DEMO-PMK-/).waitFor();}],
]);
await record('ram','RAM_KCC_MISMATCH',24.70,[
 [9.0,p=>p.getByRole('button',{name:'Prepare provisional draft'}).click()],
 [17.80,p=>p.getByRole('button',{name:'Plan an assisted visit'}).click()],
 [20.00,async p=>{await p.getByRole('button',{name:/Village B Assistance Centre/}).first().click();await p.getByRole('button',{name:'Confirm simulated appointment'}).click();await p.getByText(/^DEMO-VISIT-/).waitFor();}],
]);
await record('tenant','SUNITA_TENANT',6.10,[]);
await fs.writeFile(`${root}/recording-clips.json`,JSON.stringify(clips,null,2));await browser.close();
