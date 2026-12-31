// Run before either controller serializes the form. Native constraints handle ranges and dates.
document.addEventListener("input", (event) => {
  if (event.target.form) event.target.setCustomValidity("");
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  for (const field of form.querySelectorAll("input")) {
    const value = field.value.trim();
    const bytes = new TextEncoder().encode(field.value).length;
    let message = "";
    if (field.required && !value) message = "Please enter a value other than spaces.";
    else if (form.id !== "loginForm" && field.type === "password" && field.value &&
      (!value || [...field.value].length < 8 || bytes > 72 || field.value.includes("\0")))
      message = "Use at least 8 characters and at most 72 UTF-8 bytes, including a non-space character.";
    else if (field.type === "email" && (!/^[^.@\s][^@\s]*@[^@\s]+\.[^@\s]+$/.test(value) ||
      value.includes("..") || value.includes(".@") || value.split("@")[0].length > 64))
      message = "Enter a valid email address, such as name@example.com.";
    else if (field.type === "number" && field.value && !/^[0-9]+(?:\.[0-9]+)?$/.test(value))
      message = "Use ordinary decimal notation, for example 12 or 12.5.";
    else if (field.maxLength === 65535 && bytes > 65535)
      message = "Please shorten this text to fit the 65,535-byte limit.";
    if (message) {
      event.preventDefault();
      event.stopImmediatePropagation();
      field.setCustomValidity(message);
      field.reportValidity();
      return;
    }
  }
}, true);
