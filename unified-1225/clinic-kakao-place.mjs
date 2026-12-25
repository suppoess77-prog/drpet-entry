// Only use a curated Kakao place when the clinic name and exact registered street match.
export function verifiedKakaoPlace(address,name){
  const clinic=typeof name==='string'?name.trim().replace(/\s+/g,''):'';
  const street=typeof address==='string'?address.trim().replace(/\s+/g,''):'';
  const seenAddresses=new Set(['서울특별시성동구금호산길58(금호동2가)','서울성동구금호산길58(금호동2가)','서울성동구금호산길58','서울특별시성동구금호산길58','서울성동구금호산길581층','서울특별시성동구금호산길581층']);
  let id=null;
  if(clinic==='한빛동물병원'&&seenAddresses.has(street))id='9573728';
  if((clinic==='Dr.수동물병원'||clinic==='Dr수동물병원')&&/^(서울특별시|서울)영등포구국제금융로79(?:,롯데슈퍼2층\(여의도동,한양아파트\)|2층)?$/.test(street))id='1924773070';
  if(clinic==='25시동물병원'&&/^(서울특별시|서울)노원구한글비석로8길16(?:,?102호(?:\(중계동,대림벽산상가\))?|대림벽산상가102호)?$/.test(street))id='23298367';
  if(/^(?:24시)?(?:부천)?이지동물의료센터$/.test(clinic)&&/^(경기도|경기)부천시(?:원미구)?부일로712(?:,?(?:조양시티프라자)?(?:2층)?(?:202호)?)?(?:\(역곡동(?:,조양시티프라자)?\))?$/.test(street))id='1994967973';
  // Verified on the Kakao location pages against the public directory road number.
  if(clinic==='노원온동물병원'&&/^(서울특별시|서울)노원구노원로456(?:$|[,（(]|백암빌딩)/.test(street))id='1989072061';
  if(clinic==='앙리동물병원'&&/^(서울특별시|서울)성북구성북로66(?:$|[,（(]|1층)/.test(street))id='124267889';
  if((clinic==='스마트동물병원'||clinic==='스마트동물병원노원점')&&/^(서울특별시|서울)노원구노원로470(?:$|[,（(]|1층)/.test(street))id='1847276612';
  return id?Object.freeze({details:'https://place.map.kakao.com/'+id,pin:'https://map.kakao.com/link/map/'+id}):null;
}
