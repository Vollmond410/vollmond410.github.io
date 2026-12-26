// Поле точного ввода и ползунок управляют одним значением в об/мин.
// Диапазон задаёт пример, а не паспорт конкретного станка.
window.mountRpm = (host, {label, name=label, value, min=100, max=24000}, change) => {
  const title=document.createElement('span'), slider=document.createElement('input');
  const box=document.createElement('label'), number=document.createElement('input');
  const bounds=document.createElement('small');
  host.classList.add('vm-rpm');
  title.textContent=label;
  slider.type='range';
  number.type='number';
  number.inputMode='numeric';
  number.required=true;
  number.autocomplete='off';
  const unit=' об/мин';
  for(const field of [slider,number]){
    field.min=min;
    field.max=max;
    field.step=1;
    field.setAttribute('aria-label',name+', об/мин'+(field===slider?' · ползунок':''));
  }
  bounds.hidden=true;
  bounds.setAttribute('role','status');
  bounds.textContent='Введи целое число от '+min+' до '+max;
  number.title=bounds.textContent;
  box.append(number,unit);
  host.replaceChildren(title,slider,box,bounds);
  function set(next,typing=false){
    bounds.hidden=true;
    number.removeAttribute('aria-invalid');
    if(!typing)number.value=next;
    slider.value=next;
    slider.setAttribute('aria-valuetext',next+unit);
    if(value===next)return;
    value=next;
    change(value);
  }
  slider.oninput=()=>set(slider.valueAsNumber);
  number.oninput=()=>{
    if(number.validity.valid && Number.isInteger(number.valueAsNumber)){
      set(number.valueAsNumber,true);
    }else{
      number.setAttribute('aria-invalid','true');
      bounds.hidden=false;
    }
  };
  // Промежуточный текст не попадает в расчёт. При уходе возвращаем последнее допустимое значение.
  number.onblur=()=>set(value);
  number.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();if(number.validity.valid)number.blur();else number.reportValidity();}
  };
  set(value);
};
