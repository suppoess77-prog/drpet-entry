const states={
 SUBMITTED:{title:'관리자 승인 대기',badge:'가입 신청 완료',text:'가입 신청이 접수되었습니다.\n닥터펫 관리자의 확인을 기다리고 있습니다.\n승인 후 해당 회원 공간을 이용할 수 있습니다.',stage:1},
 REVIEWING:{title:'관리자 승인 대기',badge:'가입 신청 완료',text:'가입 신청이 접수되었습니다.\n닥터펫 관리자가 확인하고 있습니다.\n승인 후 해당 회원 공간을 이용할 수 있습니다.',stage:1},
 APPROVED:{title:'회원가입 승인 완료',badge:'관리자 승인 완료',text:'관리자 승인이 확인되었습니다.\n메인에서 로그인 후 이용 가능한 회원 공간을 확인해 주세요.',stage:2},
 REJECTED:{title:'신청 결과 안내',badge:'신청 상태 확인',text:'회원가입 신청이 승인되지 않았습니다.\n상세 내용은 닥터펫 운영팀에 확인해 주세요.',stage:0}
};
export function pendingView(result){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result?.applicationId??'')||!states[result?.status])throw Error('접수 결과를 확인하지 못했습니다. 상태 확인을 이용해 주세요.');const view={...states[result.status],status:result.status};if(['SUBMITTED','REVIEWING'].includes(result.status)&&result.reviewNoticeCode==='LICENSE_REVIEW_REQUIRED')view.text+='\n면허번호가 기존 등록 정보와 중복되었거나 입력 내용 확인이 필요합니다. 닥터펫 운영팀에 문의해 주세요.';return view;}
