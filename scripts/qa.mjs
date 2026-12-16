import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  for(const width of [1440,390]){
    const page=await browser.newPage({viewport:{width,height:960}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(process.env.BASE_URL || 'http://127.0.0.1:8808/')
    await page.waitForSelector('#mark')
    assert.equal(await page.innerText('#count'),'586 results')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.click('#mark')
    await page.reload()
    assert.match(await page.innerText('#mark'),/Reviewed/)
    await page.selectOption('#area','federal_award')
    assert.equal(await page.innerText('#count'),'463 results')
    const download=page.waitForEvent('download')
    await page.click('#export')
    const result=JSON.parse(fs.readFileSync(await (await download).path()))
    assert.equal(result.submissions.length,463)
    await page.click('#next')
    await page.getByText('Without inspection').click()
    assert.equal(await page.innerText('#count'),'410 results')
    await page.fill('#query','2022-06-CENSUS-0000247273')
    assert.equal(await page.innerText('#count'),'1 results')
    assert.deepEqual(errors,[])
    console.log(width,'passed')
    await page.close()
  }
} finally {await browser.close()}
