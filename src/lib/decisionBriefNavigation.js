export const DECISION_ANSWER_SECTIONS = Object.freeze(['edi-ai-recommendation','edi-evidence','edi-actions']);
export function navigateDecisionAnswer(id, {doc=globalThis.document, win=globalThis.window}={}) {
 if(!DECISION_ANSWER_SECTIONS.includes(id)||!doc)return false;
 const section=doc.getElementById(id);
 if(!section)return false;
 const reduced=Boolean(win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
 section.scrollIntoView?.({behavior:reduced?'auto':'smooth',block:'start'});
 const heading=(id==='edi-ai-recommendation'?section.querySelector?.('.edi-recommendation-panel h3'):null)||section.querySelector?.('h3');
 if(heading){heading.setAttribute('tabindex','-1');heading.focus?.({preventScroll:true});}
 return true;
}
