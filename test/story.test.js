import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/story.js';

const OK={theme:'friendship',keywords:['forest','moonlight']};
const story='Quillkin and a little fox shared a moonlit picnic.';
const send=(value,status=200)=>new Response(JSON.stringify(value),{status});
const detail=content=>({choices:[{finish_reason:'stop',message:{content}}]});
let client=0;
async function invoke({method='POST',headers={},body=OK,ip='test-'+ ++client}={}){
  const reply={headers:{},statusCode:200,setHeader(k,v){this.headers[k]=v;},status(code){this.statusCode=code;return this;},json(data){this.data=data;return this;}};
  await handler({method,headers:{'content-type':'application/json',...headers},body,socket:{remoteAddress:ip}},reply);
  return reply;
}
test('Story Forge API contract',async t=>{
  const orig=globalThis.fetch;
  const prior=process.env.GROQ_API_KEY;
  t.after(()=>{globalThis.fetch=orig;if(prior===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=prior;});
  process.env.GROQ_API_KEY='fake-local-test-key';
  await t.test('GET is rejected and declares allowed method',async()=>{
    const r=await invoke({method:'GET'});
    assert.equal(r.statusCode,405); assert.equal(r.headers.Allow,'POST');
  });
  await t.test('rejects unsupported media types and oversized bodies',async()=>{
    assert.equal((await invoke({headers:{'content-type':'text/plain'}})).statusCode,415);
    assert.equal((await invoke({headers:{'content-length':'513'}})).statusCode,413);
  });
  await t.test('rejects malformed, extra fields and unknown options',async()=>{
    for(const body of ['{',null,[],{theme:'other',keywords:['forest']},{...OK,nickname:'Mira'},{theme:'fantasy',keywords:['bird']},{theme:'fantasy',keywords:['forest','forest']}]){
      assert.equal((await invoke({body})).statusCode,400);
    }
  });
  await t.test('missing key returns a safe unavailable response',async()=>{
    delete process.env.GROQ_API_KEY;
    assert.equal((await invoke()).statusCode,503);
    process.env.GROQ_API_KEY='fake-local-test-key';
  });
  await t.test('checks the output before returning plain story text',async()=>{
    let calls=0;
    globalThis.fetch=async (_url,opts)=>{
      const task=JSON.parse(opts.body);
      assert.ok(opts.signal);
      if(!calls++){assert.match(task.model,/gpt-oss-120b/);return send(detail(story));}
      assert.match(task.model,/safeguard/);
      return send(detail('{"safe":true}'));
    };
    const r=await invoke();
    assert.equal(calls,2);assert.equal(r.headers['Cache-Control'],'no-store');
    assert.deepEqual(r.data,{story});
  });
  await t.test('blocks a story the safety check declines',async()=>{
    let calls=0;globalThis.fetch=async()=>send(detail(calls++?'{"safe":false}':story));
    assert.equal((await invoke()).statusCode,422);
  });
  await t.test('does not release stories if moderation is unavailable or ambiguous',async()=>{
    for(const result of ['{}','{"safe":"true"}','not-json']){
      let calls=0;globalThis.fetch=async()=>send(detail(calls++?result:story));
      const r=await invoke();
      assert.ok([422,502].includes(r.statusCode));assert.equal(r.data.story,undefined);
    }
  });
  await t.test('handles malformed provider success and hides raw provider errors',async()=>{
    globalThis.fetch=async()=>send({});
    assert.deepEqual((await invoke()).data,{error:'story_unavailable'});
    globalThis.fetch=async()=>send({error:'private diagnostic'},500);
    assert.deepEqual((await invoke()).data,{error:'story_unavailable'});
  });
  await t.test('maps provider quota errors to 429',async()=>{
    globalThis.fetch=async()=>send({},429);
    const r=await invoke(); assert.equal(r.statusCode,429);assert.equal(r.headers['Retry-After'],'60');
  });
  await t.test('process-local throttle blocks the seventh call',async()=>{
    globalThis.fetch=async()=>send({},503);
    for(let i=0;i<6;i++) assert.equal((await invoke({ip:'same-client'})).statusCode,502);
    const r=await invoke({ip:'same-client'});
    assert.equal(r.statusCode,429);assert.ok(Number(r.headers['Retry-After'])>0);
  });
});
