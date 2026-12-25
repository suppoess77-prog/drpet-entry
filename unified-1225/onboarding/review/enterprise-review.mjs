const normalizedName = value => String(value ?? '').toLowerCase().replace(/\s+/gu, '');
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;

export function matchingEnterprises(application, enterprises) {
  const name = normalizedName(application.organizationName);
  return Array.isArray(enterprises) ? enterprises.filter(row => UUID.test(row?.id)
    && typeof row.name === 'string' && normalizedName(row.name) === name) : [];
}

export function enterpriseResolution(application, enterprises, values) {
  if (application.requestedRole !== 'ENTERPRISE_USER' || values.enterpriseConfirmed !== true) {
    throw new Error('기업과 담당자 소속을 확인한 뒤 기업 확인란을 선택해 주세요.');
  }
  const matches = matchingEnterprises(application, enterprises);
  if (values.enterpriseTarget === 'CREATE_NEW') {
    if (matches.length && values.enterpriseSeparate !== true) {
      throw new Error('동명 기업이 있습니다. 별개 기업인지 확인하거나 기존 기업을 직접 선택해 주세요.');
    }
    return {mode: 'CREATE_NEW', confirmed: true, ...(matches.length ? {confirmSeparateCompany: true} : {})};
  }
  if (!matches.some(row => row.id === values.enterpriseTarget)) {
    throw new Error('기업 소속을 확인하고 연결할 기업을 직접 선택해 주세요.');
  }
  return {mode: 'EXISTING', organizationId: values.enterpriseTarget, confirmed: true};
}
