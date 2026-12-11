import {readFileSync,writeFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const output=process.argv[2];
if(!output)throw Error("Usage: node scripts/r7-existing.mjs <output.json>");
const cases=JSON.parse(readFileSync("contracts/r7-existing-tests.v1.json","utf8")).worker;
const results=[];
for(const row of cases){
    const start=performance.now();
    const result=spawnSync(process.execPath,["--test","--test-reporter=tap","--test-name-pattern="+row.pattern,row.file],
        {encoding:"utf8",timeout:240_000,maxBuffer:24_000_000});
    const count=label=>Number(result.stdout?.match(new RegExp("^# "+label+" (\\d+)","m"))?.[1]??0);
    const pass=count("pass"),fail=count("fail");
    const status=result.error?"environment":result.status===0&&pass>0?"pass":"fail";
    results.push({...row,status,pass,fail,wall_ms:Math.round(performance.now()-start)});
}
writeFileSync(output,JSON.stringify(results,null,2)+"\n");
console.log(results.map(({ids,status,pass,fail})=>({ids,status,pass,fail})));
process.exitCode=results.some(row=>row.status!=="pass")?1:0;
