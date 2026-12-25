const form=document.querySelector('#reset-request');
const guide=document.querySelector('#reset-guide');
const email=form.querySelector('input');
const contact=document.querySelector('#reset-contact');
document.querySelector('#password-help').addEventListener('toggle',event=>{
 if(!event.currentTarget.open){ form.reset();guide.hidden=true;contact.removeAttribute('href');return; }
 email.value=document.querySelector('#login-form [name=email]').value;
 email.focus();
});
email.addEventListener('input',()=>{guide.hidden=true;contact.removeAttribute('href');});
form.addEventListener('submit',event=>{
 event.preventDefault();
 if(!form.reportValidity())return;
 const body='닥터펫 비밀번호 재설정 절차를 안내해 주세요.\n가입 이메일 '+email.value.trim();
 contact.href='mailto:suppoess@naver.com?subject='+encodeURIComponent('닥터펫 비밀번호 재설정 문의')+'&body='+encodeURIComponent(body);
 guide.hidden=false;
 guide.focus();
});
