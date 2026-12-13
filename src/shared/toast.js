const toast = (message) => {
  const element = document.querySelector('#toast');
  element.replaceChildren();
  const text = document.createElement('span');
  text.className = 'toast-message';
  text.textContent = message;
  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.className = 'toast-copy';
  copyButton.textContent = 'Sao chép';
  copyButton.setAttribute('aria-label', 'Sao chép nội dung thông báo');
  copyButton.addEventListener('click', async (event) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      const input = document.createElement('textarea');
      input.value = message;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
    }
    copyButton.textContent = 'Đã chép';
  });
  element.append(text, copyButton);
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 7000);
};

export { toast };
