import assert from "node:assert/strict";
import {AsyncLocalStorage} from "node:async_hooks";

type Actor={complete:()=>void};
type Scheduled={at:number;actor:Actor;resume:()=>void};

/** Run requests to their next virtual sleep or completion before advancing.
 * Device events at the same timestamp are applied before waking requests. */
export async function runConcurrent<T>(
  clock:{time:number;runUntil:(at:number)=>Promise<void>},
  calls:{at:number;run:()=>Promise<T>}[],
):Promise<T[]> {
  const original=clock.runUntil;
  const advance=original.bind(clock);
  const context=new AsyncLocalStorage<Actor>();
  const queue:Scheduled[]=[];
  const results:PromiseSettledResult<T>[]=[];
  let remaining=calls.length;
  let fatal:unknown;
  const enqueue=(event:Scheduled)=>{
    queue.push(event);
    queue.sort((a,b)=>a.at-b.at);
  };
  clock.runUntil=async at=>{
    const actor=context.getStore();
    if(!actor)return advance(at);
    if(at<=clock.time)return;
    await new Promise<void>(resolve=>{
      enqueue({at,actor,resume:resolve});
      actor.complete();
    });
  };
  try{
    for(const [index,call] of calls.entries()){
      const actor:Actor={complete:()=>{}};
      enqueue({at:call.at,actor,resume:()=>{
        void context.run(actor,async()=>{
          try{
            results[index]={status:"fulfilled",value:await call.run()};
          }catch(error){
            fatal??=error;
            results[index]={status:"rejected",reason:error};
          }finally{
            remaining--;
            actor.complete();
          }
        });
      }});
    }
    while(remaining){
      const event=queue.shift();
      assert.ok(event,"A request has no queued virtual wake");
      await advance(Math.max(clock.time,event.at));
      await new Promise<void>(resolve=>{
        event.actor.complete=resolve;
        event.resume();
      });
    }
    if(fatal!==undefined)throw fatal;
    return results.map(result=>{
      assert.ok(result?.status==="fulfilled");
      return result.value;
    });
  }finally{
    clock.runUntil=original;
  }
}
