import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
// Track the actual JSX Route ancestry, including pathless access guards.
const routes=[];const stack=[];
for(const line of source.split(/\r?\n/)) {
 const token=line.trim();
 if(!/^<\/?Route(?:\s|>)/.test(token))continue;
 if(token==='</Route>'){stack.pop();continue;}
 const path=token.match(/path="([^"]+)"/)?.[1];
 if(path)routes.push({path,ancestors:[...stack],token});
 if(!token.endsWith('/>'))stack.push(token);
}
for(const path of ['/privacy','/terms'])test(path+' is public for signed-out and signed-in visitors',()=>{
 const matches=routes.filter(route=>route.path===path);
 assert.equal(matches.length,1);
 assert.deepEqual(matches[0].ancestors,[], 'Legal page must be outside auth, PublicOnly, shell and permission guards');
});
test('application and administration keep authentication boundaries',()=>{
 for(const path of ['/app','/dashboard','/admin/enterprise-leads']){
  const route=routes.find(route=>route.path===path);
  assert.ok(route,'Missing protected route '+path);
  assert.ok(route.ancestors.some(ancestor=>ancestor.includes('RequireAuth')),path+' must remain protected');
 }
});
test('legal page imports remain connected',()=>{
 assert.match(source,/const PrivacyPolicy\s*=\s*lazy\(/);
 assert.match(source,/const TermsOfService\s*=\s*lazy\(/);
 assert.match(routes.find(route=>route.path==='/privacy').token,/<PrivacyPolicy/);
 assert.match(routes.find(route=>route.path==='/terms').token,/<TermsOfService/);
});
