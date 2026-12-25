const messages={
 LIBRARY_LOGIN_REQUIRED:'다시 로그인해 주세요.',LIBRARY_ASSET_QUOTA:'이 공간의 자료 저장 한도에 도달했습니다. 저장 현황을 확인해 주세요.',
 LIBRARY_ASSET_UPLOAD_PENDING:'같은 파일을 저장하는 중입니다. 잠시 후 저장 결과를 다시 확인해 주세요.',LIBRARY_ASSET_CONFLICT:'이미 저장된 파일과 내용이 다릅니다. 새 파일로 올려 주세요.',
 LIBRARY_ASSET_LENGTH_MISMATCH:'파일을 모두 읽지 못했습니다. 원본 파일을 다시 선택해 주세요.',LIBRARY_ASSET_TYPE_MISMATCH:'파일 형식을 확인해 주세요.',LIBRARY_ASSET_SIGNATURE_MISMATCH:'선택한 파일의 내용과 형식이 일치하지 않습니다.',
 LIBRARY_ASSET_FORBIDDEN:'현재 이 자료를 이용할 권한이 없습니다.',LIBRARY_ASSET_UNAVAILABLE:'자료가 비공개이거나 공유가 종료되었습니다.',LIBRARY_ASSET_AUTHORITY_CHANGED:'파일을 저장하는 동안 이용 권한이 바뀌었습니다. 다시 확인해 주세요.',
 LIBRARY_STORAGE_UNAVAILABLE:'자료 저장소 연결이 지연됩니다. 잠시 후 다시 시도해 주세요.',LIBRARY_AUTHORITY_UNAVAILABLE:'자료 이용 권한을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.',
 WORKSPACE_VERSION_CHANGED:'다른 곳에서 내용을 변경했습니다. 최신 내용을 불러온 뒤 다시 저장해 주세요.',WORKSPACE_ENTERPRISE_REQUIRED:'현재 소속된 기업의 승인된 담당자만 이용할 수 있습니다.',
 WORKSPACE_SCOPE_FORBIDDEN:'선택한 공간을 이용할 권한이 없습니다.',WORKSPACE_ASSET_FORBIDDEN:'이 자료의 저장·공유 권한을 확인해 주세요.',WORKSPACE_ASSET_UNAVAILABLE:'자료를 찾을 수 없거나 이용 권한이 바뀌었습니다.',
 WORKSPACE_ASSET_LIMIT:'현재 자료 등록 한도에 도달했습니다. 잠시 후 다시 확인해 주세요.',WORKSPACE_AVATAR_FORBIDDEN:'본인 또는 현재 기업의 사진만 공개 명함에 사용할 수 있습니다.',
 WORKSPACE_CARD_EXISTS:'이 명함이 이미 있습니다. 내 명함에서 수정해 주세요.',WORKSPACE_CARD_FORBIDDEN:'이 명함을 편집할 권한이 없습니다.',WORKSPACE_CARD_UNAVAILABLE:'명함이 비공개이거나 현재 확인할 수 없습니다.',
 WORKSPACE_INVITATION_CHANGED:'초대 상태가 변경되었습니다. 목록을 다시 확인해 주세요.',WORKSPACE_INVITATION_FORBIDDEN:'이 초대를 처리할 수 있는 회원인지 확인해 주세요.',WORKSPACE_INVITATION_UNAVAILABLE:'종료되었거나 만료된 초대입니다.',
 WORKSPACE_MEMBER_UNAVAILABLE:'현재 연결할 수 없는 회원입니다.',WORKSPACE_ITEM_FORBIDDEN:'이 자료를 변경할 권한이 없습니다.',WORKSPACE_FOLDER_FORBIDDEN:'같은 자료실 안의 폴더를 선택해 주세요.',
 WORKSPACE_SHARE_FORBIDDEN:'이 자료를 선택한 대화에 공유할 권한이 없습니다.',WORKSPACE_SHARE_UNAVAILABLE:'공유가 종료되었거나 현재 참여한 대화에서 확인할 수 없습니다.',
 COMMUNITY_MANAGER_REQUIRED:'방장 또는 모임 관리자만 변경할 수 있습니다.',COMMUNITY_PAIR_MANAGEMENT_FORBIDDEN:'1:1 대화에서는 소모임 관리 기능을 사용할 수 없습니다.',COMMUNITY_MEMBER_BLOCKED:'현재 참여 상태에서는 연결할 수 없습니다.',
};
export function networkErrorMessage(code){return messages[code]||(/^WORKSPACE_INVALID_/.test(code||'')?'입력한 내용과 선택한 항목을 확인해 주세요.':null);}
