const form=document.getElementById('owner-flow-form');
for(const button of document.querySelectorAll('[data-clear-field]'))button.addEventListener('click',()=>{
 const field=form.elements[button.dataset.clearField];if(!field)return;
 field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));
 if(button.dataset.clearField==='address'){
  document.querySelector('[data-hospital-search-status]').textContent='주소를 지웠습니다. 병원을 다시 검색하고 선택해 주세요.';
  document.querySelector('[data-hospital-query]').focus();
 }else field.focus();
});
