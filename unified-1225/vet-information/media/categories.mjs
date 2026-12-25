export const categories = [
 ['news','수의 뉴스','수의'],['association','협회·학회·지부','협회'],['research','학술·임상자료','학술'],['livestock','농축산·공공기관','기관'],['search','포털·검색','검색'],['ai','AI 도구','AI'],['generalnews','일반 뉴스','뉴스'],['education','교육·입시','교육'],['university','대학·학교','학교'],['learning','일·학습','배움'],['books','도서·서점·도서관','책'],['shopping','쇼핑','쇼핑'],['fashion','패션·종합','패션'],['fashionmen','남성 패션·쇼핑','남성'],['fashionwomen','여성 패션·쇼핑','여성'],['kids','아동·유아·가족 쇼핑','키즈'],['beauty','뷰티·화장품','뷰티'],['home','집·가전·생활','집'],['finance','금융·경제·주식','경제'],['realestate','부동산','집'],['travel','여행·숙박','여행'],['transport','지도·교통·자동차','교통'],['food','먹거리·요리·배달','먹거리'],['streaming','영상·음악','영상'],['social','소셜·커뮤니티','SNS'],['culture','문화·공연','문화'],['hobby','운동·취미','취미'],['public','생활·공공','생활'],['health','건강정보','건강']
].map(([id,label,mark])=>({id,label,mark}));
export const initialIds = ['media-01','media-02','hub-21','hub-22','hub-23','hub-24','life-23','life-01','life-15','hub-17','general-4','life-35'];
// These are optional browsing examples, not inferred preferences or measured rankings.
export const ageExamples = {
 '20':['learning','education','culture','travel','fashion'],
 '30':['learning','finance','food','travel','books'],
 '40':['education','university','hobby','culture','books'],
 '50':['hobby','culture','travel','finance','books'],
 '60':['culture','books','public','travel','health']
};
