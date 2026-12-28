// CM.6.1 view models use only validated directory response data.
export function qualificationCoverage(data){
 const summary=data?.qualification_summary;
 if(summary?.status!=='available')return null;
 const visible=data.unfiltered_total,documented=summary.documented_profiles;
 if(!Number.isSafeInteger(visible)||visible<0||!Number.isSafeInteger(documented)||documented<0||documented>visible)return null;
 return {
  visible,documented,unreviewed:summary.unreviewed_profiles,activeClaims:summary.published_claims,
  held:data.held_profiles,
  percent:visible?Number((documented/visible*100).toFixed(2)):null
 };
}

export function hasQualificationFilters(filters){
 return filters.specialty!=='all'||filters.evidence!=='all';
}

export function clearQualificationFilters(filters){
 return {...filters,specialty:'all',evidence:'all',offset:0};
}
