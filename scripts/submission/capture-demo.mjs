import { chromium, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const dir='.local/submission/captures';
await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1});
const page=await context.newPage();
const scenes=[];page.on('response',async r=>{if(r.url().includes('/api/')&&r.status()>=400)console.log('API error',r.status(),await r.text());});
async function shot(id,title,note){if(await page.locator('.voice-status strong').count())await expect(page.locator('.voice-status strong')).not.toHaveText('Thinking');await page.screenshot({path:`${dir}/${id}.png`,fullPage:false});scenes.push({id,title,note,path:`${dir}/${id}.png`});}
async function controls(){await page.getByRole('button',{name:'Demo controls',exact:true}).click();}
async function seed(profile){await page.request.post('http://127.0.0.1:3000/api/session/clear',{data:{}});await page.goto('http://127.0.0.1:3000');await expect(page.getByRole('button',{name:'Start a conversation',exact:true})).toBeEnabled();await controls();await page.getByLabel('Operator token').fill('local-demo-only');await page.getByRole('button',{name:'Unlock local controls'}).click();await page.getByLabel('Fictional scenario').selectOption(profile);await page.getByRole('button',{name:'Open seeded scenario'}).click();await page.getByRole('button',{name:'Find a possible pathway'}).waitFor();}
await page.goto('http://127.0.0.1:3000');await expect(page.getByRole('button',{name:'Start a conversation',exact:true})).toBeEnabled();await shot('00-welcome','Kisan Voice','Real application interface. All farmer data is fictional.');
await seed('ANITA_ONLINE');await shot('01-anita-intake','Meet Anita: income support','A labelled seeded profile accelerates the demonstration.');
await page.getByRole('button',{name:'Find a possible pathway'}).click();await shot('02-anita-pathway','A possible PM-KISAN pathway','Preliminary screening, not an eligibility guarantee.');
await page.getByLabel('I permit checking these synthetic documents.').check();for(const name of ['id card','land record','bank reference'])await page.getByRole('button',{name:new RegExp(`${name} Select synthetic sample`)}).click();await shot('03-documents','Review synthetic documents','Fixture extraction is clearly labelled. No authenticity claim.');
await page.getByRole('button',{name:'Prepare draft',exact:true}).click();await shot('04-draft','Review an immutable draft','Confirmed facts, original units and draft version stay visible.');
await page.getByRole('button',{name:'Review submission permissions'}).click();await shot('05-details','Permission 1: check details','One response approves only this exact draft and scope.');
await page.getByRole('button',{name:'Yes, I confirm this step'}).click();await shot('06-sharing','Permission 2: sharing and declarations','The user controls the purpose and data scope.');
await page.getByRole('button',{name:'Yes, I confirm this step'}).click();await shot('07-send','Permission 3: final send','A separate final permission is required before any simulated action.');
await page.getByRole('button',{name:'Yes, send this demo'}).click();await page.getByText(/^DEMO-PMK-/).waitFor();await shot('08-online-receipt','One simulated receipt','No real registration, approval or money transfer occurs.');
page.once('dialog',d=>d.accept());await seed('RAM_KCC_MISMATCH');await page.getByRole('button',{name:'Find a possible pathway'}).click();await page.getByLabel('I permit checking these synthetic documents.').check();for(const name of ['id card','land record'])await page.getByRole('button',{name:new RegExp(`${name} Select synthetic sample`)}).click();await shot('09-mismatch','Ram Prasad / Ram Persad','A possible name discrepancy stays unresolved.');
await page.getByRole('button',{name:'Prepare provisional draft'}).click();await shot('10-provisional','A provisional KCC packet','The app does not silently edit underlying evidence.');
await page.getByRole('button',{name:'Plan an assisted visit'}).click();await shot('11-slots','A practical assistance route','Fictional centres and dates are labelled.');
await page.getByRole('button',{name:/Village B Assistance Centre/}).first().click();await page.getByRole('button',{name:'Confirm simulated appointment'}).click();await page.getByText(/^DEMO-VISIT-/).waitFor();await shot('12-offline-receipt','A checklist and simulated visit','The unresolved issue travels with the assistance packet.');
page.once('dialog',d=>d.accept());await seed('SUNITA_TENANT');await page.getByRole('button',{name:'Find a possible pathway'}).click();await shot('13-tenant','Tenancy does not end the conversation','KCC evidence/group assistance remains available for review.');
await fs.writeFile('.local/submission/scenes.json',JSON.stringify(scenes,null,2));
await context.close();await browser.close();console.log(`Captured ${scenes.length} real application states.`);
