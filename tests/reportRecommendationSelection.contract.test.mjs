import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {recommendationText,recommendationView,selectedReportRecommendation} from '../src/lib/reportRecommendations.js';
const require=createRequire(import.meta.url);
const {transpileModule,ModuleKind,JsxEmit}=require('typescript');
const first={title:'Review field coverage',why:'Capacity gap',description:'Review the county evidence.',steps:['Validate staff','Review capacity'],owner:'Field team',state:'GA'};
const second={title:'Review field coverage',description:'Different recommendation',state:'PA'};
const report={id:10,title:'Report A',sections:{recommended_actions:[first,second,'Review the full report.']}};

test('stored recommendation content and steps are shown without inventing missing details',()=>{
 const view=recommendationView(first);assert.equal(view.title,first.title);
 assert.equal(view.fields.find(row=>row.label==='Why').text,'Capacity gap');
 assert.equal(view.fields.find(row=>row.label==='Steps').text,'Validate staff\nReview capacity');
 assert.deepEqual(recommendationView('Only stored text'),{title:'Only stored text',fields:[]});
 assert.equal(recommendationText({title:'<b>Step</b>',description:'Full &amp; exact'}),'Step\nFull & exact');
});
test('selection binds report object, item and index; same titles cannot substitute another record',()=>{
 const selection={report,index:1,item:second};
 assert.equal(selectedReportRecommendation(report,selection).fields.find(row=>row.label==='State').text,'PA');
 assert.equal(selectedReportRecommendation({...report,id:11},selection),null);
 assert.equal(selectedReportRecommendation(report,{...selection,item:first}),null);
 assert.equal(selectedReportRecommendation(report,{...selection,index:-1}),null);
 assert.equal(selectedReportRecommendation(null,selection),null);
});

function harness(){
 let cursor=0,slots=[],effects=[],nodes=[],events=[];
 const same=(a,b)=>a&&b&&a.length===b.length&&a.every((value,i)=>Object.is(value,b[i]));
 const react={useState:initial=>{const key=cursor++;if(!(key in slots))slots[key]=initial;return [slots[key],value=>{slots[key]=typeof value==='function'?value(slots[key]):value;}];},useRef:initial=>{const key=cursor++;return slots[key]||(slots[key]={current:initial});},useEffect:(fn,deps)=>{const key=cursor++;if(!same(slots[key],deps)){slots[key]=deps;effects.push(fn);}}};
 const jsx=(type,props)=>({type,props:props||{}});
 const module={exports:{}};
 const source=fs.readFileSync(new URL('../src/components/reports/ReportRecommendations.jsx',import.meta.url),'utf8');
 const code=transpileModule(source,{compilerOptions:{module:ModuleKind.CommonJS,jsx:JsxEmit.ReactJSX}}).outputText;
 const mockedRequire=name=>{
  if(name==='react')return react;if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};
  if(name.includes('reportRecommendations'))return {recommendationText,recommendationView,selectedReportRecommendation};
  if(name.includes('ShowMoreList'))return {default:props=>props.items.map(props.renderItem)};
  return {default:props=>jsx('div',{...props,children:[props.title,props.subtitle,props.children,props.right]})};
 };
 new Function('require','module','exports',code)(mockedRequire,module,module.exports);
 function walk(node){
  if(Array.isArray(node)){node.forEach(walk);return;}if(!node||typeof node!=='object')return;
  if(typeof node.type==='function'){walk(node.type(node.props));return;}
  nodes.push(node);
  const target={focus:()=>events.push(`focus:${node.type}`),scrollIntoView:()=>events.push(`scroll:${node.type}`)};
  if(typeof node.props.ref==='function')node.props.ref(target);else if(node.props.ref)node.props.ref.current=target;
  walk(node.props.children);
 }
 return {render:report=>{cursor=0;nodes=[];effects=[];walk(module.exports.default({report}));effects.forEach(fn=>fn());return nodes;},events};
}
test('actual cards open the matching recommendation and focus/scroll the detail; close returns focus',()=>{
 const h=harness();let nodes=h.render(report);
 let buttons=nodes.filter(node=>node.props.className==='report-recommendation-trigger');
 assert.equal(buttons.length,3);assert.equal(buttons[1].props.type,'button');
 assert.match(buttons[1].props['aria-label'],/View recommendation/);
 buttons[1].props.onClick();nodes=h.render(report);
 const details=nodes.find(node=>node.props.id==='report-recommendation-detail');assert.ok(details);
 assert.equal(details.props.tabIndex,-1);
 assert.deepEqual(h.events,['focus:section','scroll:section']);
 const trigger=nodes.filter(node=>node.props.className==='report-recommendation-trigger')[1];assert.equal(trigger.props['aria-expanded'],true);
 const allText=JSON.stringify(nodes);assert.match(allText,/Different recommendation/);
 nodes.find(node=>node.type==='button'&&node.props.children==='Close recommendation').props.onClick();
 nodes=h.render(report);assert.equal(nodes.some(node=>node.props.id==='report-recommendation-detail'),false);assert.equal(h.events.at(-1),'focus:button');
});
test('actual detail disappears immediately when switching, replacing or deleting the report',()=>{
 const h=harness();let nodes=h.render(report);nodes.find(node=>node.props.className==='report-recommendation-trigger').props.onClick();nodes=h.render(report);assert.ok(nodes.some(node=>node.props.id==='report-recommendation-detail'));
 nodes=h.render({...report,id:11,title:'Report B'});assert.equal(nodes.some(node=>node.props.id==='report-recommendation-detail'),false);
 nodes.find(node=>node.props.className==='report-recommendation-trigger').props.onClick();
 nodes=h.render(null);assert.equal(nodes.some(node=>node.props.id==='report-recommendation-detail'),false);
});
test('string recommendations disclose missing extra details and expose full stored text',()=>{
 const h=harness();let nodes=h.render(report);nodes.filter(node=>node.props.className==='report-recommendation-trigger')[2].props.onClick();nodes=h.render(report);
 assert.ok(nodes.some(node=>node.type==='h3'&&node.props.children==='Review the full report.'));
 assert.ok(nodes.some(node=>node.type==='p'&&node.props.children==='No additional detail is stored for this recommendation.'));
});
test('page renders recommendation component from the selected report without adding a backend action',()=>{
 const page=fs.readFileSync(new URL('../src/pages/IntelligenceReports.jsx',import.meta.url),'utf8');
 assert.match(page,/<ReportRecommendations key=\{selectedReport\?\.id \|\| "none"\} report=\{selectedReport\}/);
 const component=fs.readFileSync(new URL('../src/components/reports/ReportRecommendations.jsx',import.meta.url),'utf8');
 assert.doesNotMatch(component,/api\.|fetch\(|dangerouslySetInnerHTML/);
});
