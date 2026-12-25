/* Extracted original map URL and region lookup logic. No region names corrected or refreshed. */
(function(){'use strict';
const placeSearchUrl=(province,district,neighborhood,kind)=>'https://map.kakao.com/link/search/'+encodeURIComponent([province,district,neighborhood,kind].map(x=>x.trim()).filter(Boolean).join(' '));
// Regional options are a curated convenience index, not a live administrative code API.
// Check amendments against https://www.code.go.kr/stdcode/regCodeL.do before claiming exhaustive freshness.
const PLACE_DISTRICTS={
 서울:'종로구 중구 용산구 성동구 광진구 동대문구 중랑구 성북구 강북구 도봉구 노원구 은평구 서대문구 마포구 양천구 강서구 구로구 금천구 영등포구 동작구 관악구 서초구 강남구 송파구 강동구',
 부산:'중구 서구 동구 영도구 부산진구 동래구 남구 북구 해운대구 사하구 금정구 강서구 연제구 수영구 사상구 기장군',
 대구:'중구 동구 서구 남구 북구 수성구 달서구 달성군 군위군',
 인천:'중구 동구 미추홀구 연수구 남동구 부평구 계양구 서구 강화군 옹진군',
 광주:'동구 서구 남구 북구 광산구',
 대전:'동구 중구 서구 유성구 대덕구',
 울산:'중구 남구 동구 북구 울주군',
 세종:'',
 경기:'수원시 수원시\u00a0장안구 수원시\u00a0권선구 수원시\u00a0팔달구 수원시\u00a0영통구 성남시 성남시\u00a0수정구 성남시\u00a0중원구 성남시\u00a0분당구 의정부시 안양시 안양시\u00a0만안구 안양시\u00a0동안구 부천시 광명시 평택시 동두천시 안산시 안산시\u00a0상록구 안산시\u00a0단원구 고양시 고양시\u00a0덕양구 고양시\u00a0일산동구 고양시\u00a0일산서구 과천시 구리시 남양주시 오산시 시흥시 군포시 의왕시 하남시 용인시 용인시\u00a0처인구 용인시\u00a0기흥구 용인시\u00a0수지구 파주시 이천시 안성시 김포시 화성시 광주시 양주시 포천시 여주시 연천군 가평군 양평군',
 강원:'춘천시 원주시 강릉시 동해시 태백시 속초시 삼척시 홍천군 횡성군 영월군 평창군 정선군 철원군 화천군 양구군 인제군 고성군 양양군',
 충북:'청주시 청주시\u00a0상당구 청주시\u00a0서원구 청주시\u00a0흥덕구 청주시\u00a0청원구 충주시 제천시 보은군 옥천군 영동군 증평군 진천군 괴산군 음성군 단양군',
 충남:'천안시 천안시\u00a0동남구 천안시\u00a0서북구 공주시 보령시 아산시 서산시 논산시 계룡시 당진시 금산군 부여군 서천군 청양군 홍성군 예산군 태안군',
 전북:'전주시 전주시\u00a0완산구 전주시\u00a0덕진구 군산시 익산시 정읍시 남원시 김제시 완주군 진안군 무주군 장수군 임실군 순창군 고창군 부안군',
 전남:'목포시 여수시 순천시 나주시 광양시 담양군 곡성군 구례군 고흥군 보성군 화순군 장흥군 강진군 해남군 영암군 무안군 함평군 영광군 장성군 완도군 진도군 신안군',
 경북:'포항시 포항시\u00a0남구 포항시\u00a0북구 경주시 김천시 안동시 구미시 영주시 영천시 상주시 문경시 경산시 의성군 청송군 영양군 영덕군 청도군 고령군 성주군 칠곡군 예천군 봉화군 울진군 울릉군',
 경남:'창원시 창원시\u00a0의창구 창원시\u00a0성산구 창원시\u00a0마산합포구 창원시\u00a0마산회원구 창원시\u00a0진해구 진주시 통영시 사천시 김해시 밀양시 거제시 양산시 의령군 함안군 창녕군 고성군 남해군 하동군 산청군 함양군 거창군 합천군',
 제주:'제주시 서귀포시'
};
// Reused from 9번 private demo (2026-11-08). This is a partial name list,
// NOT an official nationwide dong-code master. Never imply missing = nonexistent.
const PLACE_DONG_SAMPLES={
 '경기':{'광명시':['광명동','철산동','하안동','소하동','일직동']},
 '서울':{'종로구':['청운동','신교동','궁정동','효자동']},
 '인천':{'연수구':[]}
};
// 서울 중구청 '동주민센터' current listing, checked 2026-11-08.
// Administrative dong names; this is not the full legal-dong list.
const PLACE_OFFICIAL_DONGS={
 '서울':{'중구':['소공동','회현동','명동','필동','장충동','광희동','을지로동','신당동','다산동','약수동','청구동','신당5동','동화동','황학동','중림동']}
};
// 9번에서 검증한 2026-11-08 법정동 정본 재사용. 8번의 종전 시·도 표기는 유지합니다.
// 원천 코드에서는 광주·전남이 통합 시·도 표기로 제공됩니다. 검색 UI에서는
// 기존 광주(5개 구)와 전남(그 외 22개 시군) 선택을 각각 유지합니다.
const PLACE_REGION_PROVINCES={서울:'서울특별시',부산:'부산광역시',대구:'대구광역시',인천:'인천광역시',광주:'전남광주통합특별시',대전:'대전광역시',울산:'울산광역시',세종:'세종특별자치시',경기:'경기도',강원:'강원특별자치도',충북:'충청북도',충남:'충청남도',전북:'전북특별자치도',전남:'전남광주통합특별시',경북:'경상북도',경남:'경상남도',제주:'제주특별자치도'};
const PLACE_GWANGJU_DISTRICTS=new Set(['동구','서구','남구','북구','광산구']);
const PLACE_REGION_MASTER=window.PLACE_REGION_MASTER||{};
function getPlaceDistrictNames(province){
 const districts=Object.keys(PLACE_REGION_MASTER[PLACE_REGION_PROVINCES[province]]?.districts||{}).filter(Boolean);
 if(province==='광주')return districts.filter(x=>PLACE_GWANGJU_DISTRICTS.has(x));
 if(province==='전남')return districts.filter(x=>!PLACE_GWANGJU_DISTRICTS.has(x));
 return districts;
}
function getPlaceLegalDongs(province,district){
 const root=PLACE_REGION_MASTER[PLACE_REGION_PROVINCES[province]]?.districts;
 if(!root)return null;
 const entry=root[province==='세종'?'':district];
 return entry?Object.keys(entry.dongs||{}):null;
}

window.DP_PLACE_SOURCE=Object.freeze({placeSearchUrl,getPlaceDistrictNames,getPlaceLegalDongs,PLACE_DISTRICTS,PLACE_DONG_SAMPLES,PLACE_OFFICIAL_DONGS,provinces:['전국','서울','경기','인천','부산','대구','광주','대전','울산','세종','강원','충북','충남','전북','전남','경북','경남','제주'],kinds:[['동물병원','동물병원'],['병원','일반 병원'],['약국','약국'],['음식점','음식점'],['카페','카페'],['치과','치과'],['한의원','한의원'],['응급실','응급실'],['동물약국','동물약국'],['반려동물 미용','반려동물 미용'],['애견호텔','반려동물 호텔'],['동물장묘업','동물 장묘'],['편의점','편의점'],['대형마트','대형마트'],['주유소','주유소'],['전기차 충전소','전기차 충전소'],['주차장','주차장'],['미용실','미용실'],['세탁소','세탁소'],['헬스장','헬스장'],['도서관','도서관'],['우체국','우체국'],['은행','은행'],['공원','공원'],['숙박','숙박'],['자동차 정비소','자동차 정비소'],['','직접 입력']]});
})();
