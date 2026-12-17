const text=value=>typeof value==='string'?value.trim():'';
export function vendorContactLinks(record={}){
 if(!record||typeof record!=='object'||record.source==='modeled_baseline')return [];
 const website=text(record.website),email=text(record.email||record.contact_email),phone=text(record.phone);
 const result=[];
 if(website){let href=null;try{
  if(!/[\s\u0000-\u001f\u007f]/.test(website)){
   const supplied=/^[a-z][a-z0-9+.-]*:/i.test(website)?website:'https://'+website;
   const url=new URL(supplied);if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&url.hostname.includes('.'))href=url.href;
  }
 }catch{}result.push({type:'website',label:'Website',value:website,href});}
 if(email)result.push({type:'email',label:'Email',value:email,href:email.length<=254&&/^[^\s@<>?"\\:]+@[^\s@<>?"\\:]+\.[^\s@<>?"\\:]+$/.test(email)?'mailto:'+encodeURIComponent(email):null});
 if(phone){const digits=phone.replace(/[^0-9]/g,'');result.push({type:'phone',label:'Phone',value:phone,href:/^\+?[0-9(). -]+$/.test(phone)&&digits.length>=7&&digits.length<=15?'tel:'+(phone.startsWith('+')?'+':'')+digits:null});}
 return result;
}
