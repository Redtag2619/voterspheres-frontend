export function vendorFilingLink(record={}){
 if(record.filing_image_status==='conflicting_references')return null;
 const references=[record.filing_image_number,record.image_number,record.fec_image_number].filter(value=>typeof value==='string'&&/^[0-9]{10,30}$/.test(value));
 const distinct=[...new Set(references)];
 return distinct.length===1?{number:distinct[0],url:'https://docquery.fec.gov/cgi-bin/fecimg/?'+distinct[0]}:null;
}
